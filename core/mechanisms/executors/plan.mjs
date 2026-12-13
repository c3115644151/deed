// mechanisms/executors/plan: the one file both sides edit. A person or an agent reads the draft,
// changes the ticks and the words, and submits it once. Parsing lives here so
// the rules about what a line means are in one place instead of in the command.
//
// The file is inside .deed/, so the workspace snapshot never counts it as work:
// editing the plan is not a change to the workspace, it is a change to say what
// the work was.

import { awaitingVerdict } from "../../facts/review.mjs";
import { currentSession, groupsOf } from "./session.mjs";
import { notYet } from "../../policy/gate/queued.mjs";
import { takingSegment } from "../../policy/segment.mjs";

export const HEAD = "# 这一期要做成什么";


// 条目只有一种形状：一个方框 + 可选号 + 标题。四种状态都在方框里说，
// 不再有 "~~" 这种挂在行首的记号——那是第二套语法。
//   - [?] 标题       新条目（submit 领号）
//   - [ ] T1 标题    还没做
//   - [x] T1 标题    已交付（必须写 交付：）
//   - [~] T1 标题    不做了（必须写 理由：）
// 注记只有一种开头：两个空格一个箭头，后面跟一个词——延后 或 下一段。
const FIELD = /^\s*(?:→\s*)?(标准|依据|背景|来自|交付|理由|延后|下一段|改到下一段)\s*[：:]\s*(.*)$/u;
// 号后面可以不写标题：一行的标题是空的，账本里那条本来就有标题（撤回一条交过的条目
// 只要写回 "- [ ] T7" 加一行 理由：，不必把标题再抄一遍）。号必须顶到行尾或跟一个空格，
// 否则 "T7x" 会被读成号——那正是这条正则唯一要防的事。
const CHECK = /^\s*-\s*\[([ xX~?])\]\s+(?:(T\d+)(?:\s+|$))?(.*)$/u;
const LEGACY_FRESH = /^\s*-\s*\?\s+(.*)$/u;
const LEGACY_DROPPED = /^\s*~~\s*(T\d+)\s*(.*)$/u;
const HEADING = /^(#{1,6})\s*(.*)$/u;

const fieldOf = (word) => ({
  标准: "criteria",
  依据: "source",
  背景: "background",
  来自: "topic",
  交付: "claim",
  理由: "why",
  延后: "later",
  下一段: "carry",
  改到下一段: "carry",
})[word];

// What the file says, in the order it says it. Nothing here decides whether the
// batch is allowed; that is the command's business, and fold has the last word.
export function parse(text) {
  const items = [];
  const sections = [];
  const problems = [];
  const goal = [];
  let where = null;
  // 节是条目排在哪里的依据：同一段里的先后按文件里的先后算，不按条目编号算。
  // 条目一旦离开它那一节，位置就变了——这是这份文件唯一说「顺序」的地方。
  let section = 0;
  let item = null;
  // 条目一出现，前面的散文就不再是「这一期要做成什么」了：那是写错位置的句子。
  let started = false;
  let inComment = false;
  const lines = text.replace(/^\uFEFF/u, "").split(/\r?\n/u);
  for (const [index, raw] of lines.entries()) {
    const at = index + 1;
    const line = raw.replace(/\s+$/u, "");
    if (line.trim() === "") continue;
    // 注释是给人看的（写法和现在的形状都印在那里）：它不是这一期要做成什么的一部分。
    // 从 <!-- 到 --> 之间整段跳过，所以注释可以写好几行。
    if (inComment) {
      if (line.includes("-->")) inComment = false;
      continue;
    }
    if (line.trim().startsWith("<!--")) {
      inComment = !line.includes("-->");
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      where = heading[1].length === 1 ? "goal" : "segment";
      item = null;
      if (where === "segment") {
        section += 1;
        // 节头写的是哪一段：写了 S02.21 就落那一段；空着的节 submit 领一个新号。
        // 括号里那句是给人看的说明（草稿自己就写着「下一段（…）」，说这一段还是否接收交付）：
        // 它是注记，不是段名。把括号剥掉，空标题的节才真的是「领一个新号」。
        sections.push({
          index: section,
          title: heading[2].replace(/^段\s*/u, "").replace(/（[^）]*）\s*$/u, "").trim(),
        });
        started = true;
      }
      continue;
    }
    const check = CHECK.exec(line);
    if (check) {
      const mark = check[1].toLowerCase();
      const box = mark === "x" ? "x" : mark === "~" ? "~" : mark === "?" ? "?" : " ";
      // 「?」那条没有号：新条目在 submit 那一刻才领。
      item = { id: box === "?" ? null : (check[2] ?? null), title: check[3].trim(), box, at, section };
      items.push(item);
      started = true;
      continue;
    }
    // 旧写法照读：以前新条目写 "- ? 标题"、放弃写 "~~ T1 标题"。
    const fresh = LEGACY_FRESH.exec(line);
    if (fresh) {
      item = { id: null, title: fresh[1].trim(), box: "?", at, section };
      items.push(item);
      started = true;
      continue;
    }
    const dropped = LEGACY_DROPPED.exec(line);
    if (dropped) {
      item = { id: dropped[1], title: dropped[2].trim(), box: "~", at, section };
      items.push(item);
      started = true;
      continue;
    }
    const field = FIELD.exec(line);
    if (field) {
      if (!item) {
        problems.push("第 " + at + " 行的「" + field[1] + "：」不属于任何条目");
        continue;
      }
      const key = fieldOf(field[1]);
      if (item[key] !== undefined) {
        problems.push("第 " + at + " 行：条目 " + (item.id ?? item.title) + " 的「" + field[1] + "：」写了不止一遍");
        continue;
      }
      item[key] = field[2].trim();
      continue;
    }
    if (where === "goal" && !started) {
      // 目的是一句话，写在所有条目之前。第二句多半是想写条目却忘了缩进或忘了
      // - [ ]——说出来，别把它悄悄拼进那一句话里。
      if (goal.length > 0) {
        problems.push("第 " + at + " 行读不懂：这一期要做成什么只写一句话（多出来的这句要么是条目，要么是写错了）");
        continue;
      }
      goal.push(line.trim());
      continue;
    }
    problems.push("第 " + at + " 行看不懂：" + line.trim());
  }
  const ids = items.filter((one) => one.id).map((one) => one.id);
  const twice = ids.filter((id, at) => ids.indexOf(id) !== at);
  if (twice.length > 0) problems.push("同一个条目标了两次：" + [...new Set(twice)].join("、"));
  // 条目只知道自己属于第几节；节头把"第几节"翻成"哪一段"。
  for (const item of items) {
    const sec = sections.find((one) => one.index === item.section) ?? null;
    item.sectionTitle = sec ? sec.title : "";
  }
  return { goal: goal.join(" ").trim(), items, sections, problems };
}

// 一组一行注释：markdown 里看不见它，纯文本里也只占一行——但读的人知道哪几条是做过的。
const GROUP_NOTE = {
  doing: "：只做这一条，做完立刻勾上，再动下一条",
  waiting: "：上面那条做完再动",
  settled: "：交过的，往下沉",
  closed: "：不做了的，沉到最后",
};

const bullet = (task) => {
  if (task.status === "dropped") return "- [~] " + task.id + " " + task.title;
  // 判过的条目也算交过了：草稿把它们画成未勾选，下一次 submit 就会当成
  // 「还没做」，或者让已经判过的一段重新被勾一遍。
  const box = task.status === "done" || task.status === "accepted" ? "[x]" : "[ ]";
  return "- " + box + " " + task.id + " " + task.title;
};

// 草稿只画要过目的东西：目的、现在接收交付的段、排着的下一段、还没做完的条目。
// 已关闭的段不再常驻——它们的事实全在账本里，草稿上只留一行数。
// 说明印成注释：解析器整段跳过它。例子写成 "例：- [?] 标题" 这一种：前面那两个
// 字让它既不是条目行、也不带号，按行改文件的脚本找 `^- \[x\] T7` 时不会撞上它，
// 而第一次读这份文件的人照着改一行就会写——不写例子，每个人都要先把语法猜一遍。
const LEGEND = [
  "<!-- 这份文件是这一期的清单：它是账本的同步视图，不是第二个真相——账本变了，deed submit 会按账本重画它。",
  "     改它，然后 deed submit 一次记账；一次只交一条，交完那一条就没有第二处要改。",
  "     先 deed submit --check 只看这一面落不落得下去：不记账、不跑命令，一处说不通就把那几条一次印全。",
  "     每条条目一行，开头是一个方框：方框里 ? = 新条目、空着 = 还没做、x = 已交付、~ = 不做了。",
  "     方框后面跟着号和标题；改的时候只动方框与下面那几行。改标题、改标准走命令（deed task title / criteria）——",
  "     在这份文件上换掉它们会被整批拒：文件看不出那是笔误还是换了一套标准。",
  "     照这两组写（「例：」只是举例，不是条目；照抄的时候把这两个字删掉）：",
"       例：## 段                     这一行开一段：只写「## 段」三个字，段号由 submit 发",
  "       例：- [?] 补上退款失败时的重试",
  "       例：  标准：期望：npm test => 129 pass；右边要一个数或一句带引号的话：=> \"all green\"",
  "       例：- [x] … 交过的那条",
  "       例：  交付：npm test 129/129",
  "     标准只收两种写法：期望：<命令> => <一个数，或一句引号里的字>，或 看：<一个数、一句引号里的字>。",
  "     右边要具体到一个数或一句引号里的话：「ok」「跑绿了」这类不算，提交时收不进来。",
  "     一条条目可带一行 依据：能点回哪一轮立了它的原话；标题说的是要消掉什么现象。",
      "     再带一行 背景：一两句说清为什么是这件事——没读过前面几轮的人靠它敢动手。",
  "     来源写一行 来自：第 N 轮——那一轮真的在账本里才认；旧账本里记过的 D／O／R 号照读。",
  "     勾上就得写一行「交付：」——跑了什么、结果几比几；不做了就得写一行「理由：」。",
  "     注记两行：箭头加「延后：」这一次不做；箭头加「下一段：」送去下一段接着做，不是放弃。",
  "     顺序就是你排的行序——上下挪一下就行，账本不记「排第几」；一次只交一条。 -->",
].join("\n");

export function draft(session) {
  const out = [HEAD, session.goal?.text ?? "（还没写：一句话说清这一期要做成什么）", "", LEGEND, ""];
  // 关闭与否只有一种写法：closedAt 有值就是关了（null 与 undefined 都是没关）。
  const open = session.segments.filter((one) => one.closedAt == null);
  const closed = session.segments.filter((one) => one.closedAt != null);
  if (closed.length > 0) {
    // 最近封存的那一段还带着条目名，更早的只留个数：清单一份一份往上长，
    // 每份都从头列一遍已经封存的段，读的人就找不到当前这一段在哪里。
    const last = closed[closed.length - 1];
    const older = closed.slice(0, -1);
    if (older.length > 0) {
      const counts = older.map((one) => one.id + " " + session.tasks.filter((task) => task.segment === one.id).length);
      out.push("<!-- 更早封存 " + older.length + " 段（不再过目）：" + counts.join(" · ") + " -->", "");
    }
    const mine = session.tasks.filter((task) => task.segment === last.id);
    out.push("<!-- 最近封存 · " + last.id + "：" + (mine.length ? mine.map((task) => task.id).join(" ") : "一条都没有") + " -->", "");
  }
  for (const segment of open) {
    const tasks = session.tasks.filter((one) => one.segment === segment.id);
    // 空着也印：清单预排的那一节如果一条条目都没有，它就不是"没有内容"，而是"排了、还没往里放"。
    // 不印它，人看不见这一段，submit 又会把下一件活开进新的一段——那一段就永远开着，
    // 最后挡住签收（账本里没有任何一条事件能把它关掉）。
    out.push("## 段 " + segment.id);
    // 只有"排好的下一段"才印这句：它前面还有一段没接收交付。这是 takingSegment 的那一条。
    const taking = takingSegment(session);
    if (taking && taking.id !== segment.id) out.push("<!-- " + notYet(segment.id, taking.id) + " -->");
    // 组与组之间空一行：四组挨着写，读的人看不出哪几条是交过、哪几条是退回来的。
    const groups = groupsOf(tasks);
    for (const [n, group] of groups.entries()) {
      // 交过、判过、延后、放弃的折成一行（号仍列出来）：它们的整段事实在账本上，
      // 逐条印出来只会把「还没做什么」推到几十行之外。撤回一条交付时写一行
      // "- [ ] T7" 加一行 理由： 就够了，标题与标准由账本说。
      if (group.key === "settled" || group.key === "closed") {
        out.push(
          "<!-- " + group.label + "（" + group.tasks.length + " 条）" + GROUP_NOTE[group.key] +
            "：" + group.tasks.map((task) => task.id).join(" ") + " -->",
        );
        continue;
      }
      if (n > 0) out.push("");
      out.push("<!-- " + group.label + "（" + group.tasks.length + " 条）" + GROUP_NOTE[group.key] + " -->");
      for (const task of group.tasks) {
        out.push(bullet(task));
        if (task.background) out.push("  背景：" + task.background);
if (task.source) out.push("  依据：" + task.source);
        if (task.topic) out.push("  来自：" + task.topic);
        out.push("  标准：" + task.criteria);
        const last = task.evidence[task.evidence.length - 1];
        if (last) out.push("  交付：" + last.claim);
        if (task.status === "deferred") out.push("  → 延后：" + (task.deferredWhy ?? ""));
        if (task.status === "dropped") out.push("  理由：" + (task.dropWhy ?? task.deferredWhy ?? ""));
      }
    }
    out.push("");
  }
  // 新条目落在哪一段，只说 core/facts/segment.mjs 的 segmentOf 那一种：
  // 已发出的那份清单还没人回答（在审）时 ? 落到下一段；结论落过之后仍落在这一段
  // （通过之后追加的活要再走一次审查，才轮得到它们的结论）。
  // 从前这里另写了一句「等判决的段不再收新条目」——与 segmentOf 相反，草稿说的落点
  // 和活真正的落点不是同一段（S03 的那条发现就是这么来的）。
  const last = open.at(-1) ?? null;
  if (!last) out.push("## （这一段的活都结束了：写在这里的 ? 会开下一段）", "");
  else if (awaitingVerdict(session, last))
    out.push("## （" + last.id + " 在等结论，它不再收新条目：写在这里的 ? 落到下一段，submit 时才领号）", "");
  return out.join("\n");
}

// 卡上的执行器入口：deed mechanism run plan
export function decide({ doc, input = {} }) {
  const session = input.session ?? currentSession(doc);
  if (!session) return null;
  return { text: draft(session) };
}
