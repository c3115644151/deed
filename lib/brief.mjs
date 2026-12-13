import fs from "node:fs";


import path from "node:path";

import { reproducible, tasksIn } from "../core/policy/task.mjs";

import { settledSince } from "../core/policy/review/settled-result.mjs";

import { acceptOf, ensureSessionDirs } from "./session-dir.mjs";
import { ensureDirs } from "./store.mjs";

import { fileStamp, stamp0 } from "./format.mjs";

import { scratchRoot } from "./tmp.mjs";

// 审查清单是唯一落到账本外、又要交给别人的文件：先算好文件名（plan），
// 再在账本收下这条事实时才写盘（write）。中间失败，磁盘上什么也不留。

// 审查者的临时区开在仓库外：仓库里的目录一旦被当成临时区，把整个工作区复制进去
// 就成了自己套自己，而且一次 git add -A 就会把它带进提交。它也不进账本、不归仓库管。
export function scratchPath(name) {
  return path.join(scratchRoot("review"), "deed-scratch", String(name).replace(/\.md$/u, ""));
}

// 结论落地时按同一条规则把它删掉：名字来自那份清单的文件名，不另存一份，也就不会对不上。
export function removeScratch(briefFile) {
  fs.rmSync(scratchPath(path.basename(String(briefFile))), { recursive: true, force: true });
}

// 角色包：清单说"审什么"，这一份说"怎么审"。两份一起交出去，账本里记着
// 它们各自的路径与生成时刻——换掉其中任何一份，写结论时会看出来。
function guideText(subject, target, briefName, answerName, scratch, nth = 1) {
  return [
    "# 审查者 · " + subject,
    "",
    "这一段交给你。同一目录里有三份，各自管一件事：",
    "  清单（审什么）：" + briefName,
    "  角色包（这一份，怎么审）：" + path.basename(String(answerName)).replace(/-answer\.md$/u, "-reviewer.md"),
    "  结论文件（改这一份）：" + answerName,
    "",
    "把结论写进那份 answer.md，然后 deed review --submit 记账。命令只读这一份文件：",
    "写文件的是审查者；记账的那一下由协调者做（deed review --submit --as <协调者的名字>），账本记下是谁把它记进去的。",
    "文件里写错了，整批不落，它会告诉你第几行。同时有几段在等结论时，加 --segment " + target + "。",
    "",
    "审查是可选工具：这一段不判也行——把结论写成「跳过」，在「为什么」里写一句。",
    "怎么验由你自己安排：可以只读、可以把整个工作区复制到仓库外跑、遇到不清楚的先问。",
    "",
    "## 这一段到这一步",
    "",
    (nth > 1
      ? "这是这一段的第 " + nth + " 份清单：前几份判过了，先找出上一份点过哪几条。"
      : "这是这一段的第一份清单。") +
      "你要判的是这一次的变动，不是把这一段的活从头摸一遍。",
    "",
    "## 先读标准，再读代码",
    "",
    "每条条目都写了做完的标准。先把标准读完再动手——先看代码会让人替作者找理由。",
    "",
    "## 不信交付记录，逐条复跑",
    "",
    "交付记录是作者自己写的。它说跑了测试，你就跑一遍；它说接口返回 200，你就发一次请求；",
    "它说读了哪个文件，你就打开看。跑不动、跑出来不一样，就是没达成；跑不动又说不清原因，写看不出。",
    "",
    "## 每条标准给一个判断",
    "",
    "在「每条的判定」里，系统已经预填了号与标题，你只在行尾补一种：",
    "  达成 / 没达成：为什么 / 看不出：缺什么。",
    "通过 = 每条达成；不通过 = 至少一条没达成（那几条就是会被退回重做的条目）；",
    "跳过 = 这一次不判，不要求逐条判定。",
    "",
    "## 往边界上探",
    "",
    "标准通常只说正常路径。至少试一次：空输入、重复调用、越界值、失败路径、两个入口写同一份数据、",
    "并发时谁先写入账本。真问题大多在作者演示的那条路之外。",
    "",
    "## 补充怎么写",
    "",
    "「补充」里自由写看到的几件事，不改结论，随结论一起落进账本。每条写清：",
    "现象 + 为什么（看到的实际行为，不是推测）+ 依据在哪（命令、输出、文件:行）+ 怎么改（一句话）。",
    "四条齐了，写的人不用回来问你。",
    "",
    "## 你怎么动手",
    "",
    "可以跑任何命令：跑测试、发请求、读文件、把整个工作区复制到临时区做破坏性实验。",
    "临时区（清单发出去时开的，写结论时连同里面的一切一起删掉）：",
    "",
    "    " + scratch + "",
    "",
    "- 在那里造夹具、改一处判断看用例是否真红、跑损坏的数据——随便。",
    "- 仓库里的东西一个字节都别动：这一段已经冻结在审，你改了这一段的东西，这份清单就不再是现在这一段，",
    "  结论也落不下来（重放会按当时的字节逐条点名）。要改，是作者的事：他得先撤回这份清单。",
    "- 别改账本（.deed/）：谁说了什么、谁判的，是别人读你的依据。",
    "- 不能提交：审查不是改这一期，提交会把你的过程材料留进项目历史，也让后面的人以为那是作者的活。",
    "- 别替作者修：发现写清楚就够了，改是他下一次交付的事。",
    "",
    "每条结论与发现都要配复现路径：命令加实际输出，或 文件:行。没有复现路径的发现，",
    "读的人只能重做一遍才知道你说得对不对。",
    "",
    "这份角色包、清单与结论文件的路径一起记进了账本（review.brief）：账本记的是它们在哪，不比字节——",
    "改了其中任何一份，账本看得出来吗？看不出来。写结论只看它们还在不在。",
    "",
  ].join("\n");
}

// 一条条目在清单上的样子。
// 一批 submit 里的几条交付共用一份工作区差，分不出哪条改了哪份。数出来说清楚，
// 比让读的人自己发现「三份记录一模一样」好。
// 批号说的是「这一批记账那一刻」；条数由记账时的账本记下。撤回同批的一条之后
// 数目还是原来的那个：剩下的条数做分母的话，2 条一批撤回一条就成了「单条的一批」。
function batchInfo(tasks) {
  const seen = new Map();
  const book = (key) => {
    if (!seen.has(key)) seen.set(key, { size: 0, live: 0, undone: 0 });
    return seen.get(key);
  };
  for (const task of tasks) {
    for (const proof of task.evidence) {
      if (!proof.batch) continue;
      const one = book(proof.batch.at);
      one.live += 1;
      if (proof.batch.size) one.size = Math.max(one.size, proof.batch.size);
    }
    for (const gone of task.undone ?? []) {
      if (!gone.batch) continue;
      const one = book(gone.batch.at);
      one.undone += 1;
      if (gone.batch.size) one.size = Math.max(one.size, gone.batch.size);
    }
  }
  for (const one of seen.values()) one.size = Math.max(one.size, one.live + one.undone);
  return seen;
}

function batchLine(one) {
  if (!one || (one.size < 2 && one.undone === 0)) return "";
  return (
    "\n  - 同批交付：这一批共 " + one.size + " 条" +
    (one.undone > 0 ? "（其中 " + one.undone + " 条已撤回）" : "") +
    "，改动记在每一条上（一次 submit 只量一次差）"
  );
}

function taskBlock(task, batches = new Map(), rebuts = []) {
  // 放弃的条目：这一条不做了。它的标准可能就是写错的那一句（别让人把旧值当现状读），
  // 交付也不必再核——只留一行「为什么放弃」，读的人知道这一条走过哪。
  if (task.status === "dropped")
    return [
      "### " + task.id + " · " + task.title + "（已放弃）",
      "",
      "- 放弃：" + (task.deferredWhy ?? "没有写理由"),
      "- 标准不再列：这一条不做了，旧标准可能与现在的做法不一致",
      "",
    ];
  return [
    "### " + task.id + " · " + task.title,
    "",
    // 一条进来就得先能读懂它在说什么：审查者与后来的接手者手里都没有这一段的对话。
    ...(task.background ? ["- 背景：" + task.background] : []),
    "- 标准：" + task.criteria,
      ...(task.source ? ["- 依据：" + task.source] : []),
    // 状态不印：能进这份清单的条目本来就是交过的（没交完的段出不了清单），
    // 逐条写「done」等于把前提重说五十九遍。只有"不是交付"的那几种才值得一行：
    // 放弃、延后——它们是决定，审查者要知道为什么不做。
    ...(task.status === "dropped" || task.status === "deferred"
      ? [
          "- " + (task.status === "dropped" ? "放弃" : "延后") + "：" +
          (task.deferredWhy ?? "没有写理由"),
        ]
      : []),
    ...task.evidence.map((proof) => {
      // 动过哪几个文件：审查者要知道往哪儿看，但一屏里六条也就够了——
      // 清单是"从哪儿下手"，不是"完整的工作记录"，全列出来只会把他推到别处去。
      const files = (proof.files ?? []).map((one) => one.path);
      const shown = files.slice(0, 6).join("、") + (files.length > 6 ? "…（共 " + files.length + " 个）" : "");
      // † 标记只是说法的那种交付：开头的判读说明已经解释过一次，逐条重复是噪音。
      const bare = !reproducible(proof);
      return (
        "- 交付" + (bare ? "†" : "") + "：" + (proof.claim ?? "") + "（" + proof.by + " " + stamp0(proof.at).slice(5).trim() + "）" +
        (files.length === 0 ? "" : "\n  · 动过 " + shown) +
        (proof.run ? "\n  · 跑过 " + proof.run.command + " · 退出 " + proof.run.exit +
            (proof.run.tests === null ? "" : " · " + proof.run.pass + "/" + proof.run.tests) : "") +
        (proof.batch ? batchLine(batches.get(proof.batch.at)) : "") +
        (proof.expects ?? []).map((one) => "\n  · 核过 " + one.command + " => " + one.want).join("")
      );
    }),
    // 撤回过的放弃：清单要看得见这条走过那一遭，不然「未做」与「一直没做」分不出。
    ...(task.revived ?? []).map(
      (one) =>
        "- 撤回过的放弃：" + one.why + "（" + one.by + " · " + stamp0(one.at) + "）· 它回到未做，可以重新交付",
    ),
    ...(task.undone ?? []).map(
      (one) =>
        "- 撤回的交付：" +
        one.why +
        "（" +
        one.by +
        " · " +
        stamp0(one.at) +
        "）· 那条不计入" +
        ((one.undoes ?? []).length > 0
          ? "；它当时动过的是 " + one.undoes.map((file) => file.path).join("、")
          : "；它当时没有记下任何内容"),
    ),
    // 作者对着某一条判定说的话：与判定并排，不改它（解释通道）。
    ...rebuts.map((one) => "- 解释（对 " + one.rebut + "）：" + one.why + "（" + one.by + " · " + stamp0(one.at).slice(5).trim() + "）"),
    "",
  ];
}

// 上一份落下来的不合格结论点了哪几条、其中哪几条已经重交。只有最近那份算数：
// 更早的已经被它顶掉了（或者这一段已经通过了）。
function previousRound(session, segment) {
  const last = session.reviews.filter((one) => one.segment === segment.id).at(-1);
  if (!last || last.verdict === "pass") return [];
  const named = (last.rework ?? []).filter(Boolean);
  if (named.length === 0) return [];
  const again = session.tasks.filter(
    (task) => named.includes(task.id) && task.evidence.some((proof) => proof.at > last.at),
  );
  return [
    "## 上一份结论点了哪几条",
    "",
    "- 点名：" + named.join("、") + "（" + last.by + " · " + stamp0(last.at).slice(5).trim() + "）" +
      (last.what ? "· " + last.what : ""),
    "- 已重交：" + (again.length > 0 ? again.map((task) => task.id).join("、") : "还没有") +
      "——它们要在这一份里逐条看；没重交的就是上一次那个样子。",
    "",
  ];
}

// 结论文件：审查者唯一要改的那一份。系统预填每条的号与标题，行尾留一个判断；
// 解析只认机械可读的四种写法，写错了整批不落并指出第几行。
function answerTemplate(segment, tasks) {
  return [
    "# 审查结论 · " + segment.id,
    "",
    "<!-- 改这份文件，然后 deed review --submit（同时有几段在等结论时，加 --segment " + segment.id + "）。",
    "     四块只留你要的那一块：结论、每条的判定、补充、为什么。",
    "     结论那一行只写一种：结论：通过 / 结论：不通过 / 结论：跳过（写完后把「结论：」后面补上）。",
    "     每行以 - T<号> 开头，行尾补上判断：达成 / 没达成：为什么 / 看不出：缺什么（不补就是没判）。",
    "     通过 = 每条达成；不通过 = 至少一条没达成（那几条会退回重做）；跳过 = 这次不判。",
    "     跳过与不通过都要在「为什么」里写一句。 -->",
    "",
    "结论：",
    "",
    "## 每条的判定",
    "",
    ...(tasks.length > 0
      ? tasks.map((task) => "- " + task.id + " " + task.title)
      : ["<!-- 这一份没有要重判的条目：判定沿用上一份 -->"]),
    "",
    "## 补充",
    "",
    "## 为什么",
    "",
    "",
  ].join("\n");
}

export function planBrief(root, open, segment, at) {
  ensureDirs(root);
  // 清单、角色包、结论三份住在这一份档案的验收目录里：档案是对象，审查不再平摊在工作区上。
  const accept = acceptOf(root, open);
  ensureSessionDirs(root, open);
  fs.mkdirSync(accept, { recursive: true });
  const tasks = tasksIn(open, segment);
  // 每次出清单都列这一段的全部条目：上一次判过什么，写在上一次的清单里，
  // 不靠这一次去猜（拿内容指纹去认"没变过"，在天天改文件的仓库里一次也没成立过）。
  const settled = new Map();
  for (const task of tasks) {
    const last = settledSince(open, task);
    if (last) settled.set(task.id, last);
  }
  const judged = tasks.filter((task) => settled.has(task.id));
  const fresh = tasks.filter((task) => !settled.has(task.id));
  const bare = fresh.filter((task) => task.evidence.every((proof) => !reproducible(proof))).length;
  // 清单、角色包与结论文件同名成对：谁少了都不算一对。
  const base = (n) => path.join(accept, segment.id + "-" + fileStamp(at) + (n === 1 ? "" : "-" + n));
  let n = 1;
  let file = base(n) + ".md";
  while (
    fs.existsSync(file) ||
    fs.existsSync(base(n) + "-reviewer.md") ||
    fs.existsSync(base(n) + "-answer.md")
  ) {
    n += 1;
    file = base(n) + ".md";
  }
  // 结论文件是审查者唯一要改的那一份：路径由清单名推出来，不另起一套编号。
  const answerPath = base(n) + "-answer.md";
  const text = [
    "# 审查清单 · " + segment.id,
    "",
    "档案 " + open.id + " · 段 " + segment.id + " · " + tasks.length + " 条 · 生成于 " + stamp0(at),
    "",
    // 判读说明只说一次：后面每条再重复，读的人要先跳过五十九行一样的字才看到要判的东西。
    "判读说明：每条只有「标准」与「交付」是要判的。† 的交付没有配可核的命令" +
      (bare > 0 ? "（这一份里 " + bare + " 条）" : "") +
      "，那句话可以是真的，但账本里没有东西能核它——要信就自己跑一遍。",
    "跑过／核过 的数字与输出是记账那一刻跑出来的：今天再看可能已经不对，你要用就当场重跑。",
    ...(() => {
      const dropped = tasks.filter((one) => one.status === "dropped");
      return dropped.length === 0
        ? []
        : ["放弃的条目（标准不再列，不必判）：" + dropped.map((one) => one.id + " " + one.title).join("；")];
    })(),
    "",
    // 上一份结论点了哪几条：这一份是接着它写的，抬头得说清接的是哪一句，
    // 否则审查者只能自己翻账本（翻到的还是作者自述）。
    ...previousRound(open, segment),
    "## 要审的条目",
    "",
    // 已经判过、之后一个字节都没动过的：不再展开——重判一遍是把别人的工作重做，
    // 也把"谁判了什么"变成两处都能改的事。清单上留一行，看得见它属于这一段。
    ...judged.flatMap((task) => [
      "- " + task.id + " · " + task.title + " · 上次 " + settled.get(task.id).verdict +
        "（" + stamp0(settled.get(task.id).at).slice(5).trim() + "）· 之后没动过，判定沿用",
    ]),
    ...(judged.length > 0 ? ["", "## 要重判的（新交的、改过的、上次没过的）", ""] : []),
    ...fresh.flatMap((task) =>
      taskBlock(task, batchInfo(tasks), (open.rebuts ?? []).filter((one) => one.on === task.id && one.segment === segment.id)),
    ),
    "## 怎么审",
    "",
    "对每条标准看交付够不够证明它达成；只看这一段，不替它补未来的事。",
    "结论写进同目录的 " + path.basename(answerPath) + "（每条的判定、补充、为什么），再 deed review --submit。",
    "通过 = 每条达成；不通过 = 至少一条没达成；跳过也要在「为什么」里写一句。",
    "",
  ].join("\n");
  // 审查者的临时区：清单发出去时开，结论落地时删。它不属于工作区，也不进账本——
  // 开在仓库外（名字由这份清单的文件名定），把整个工作区复制进去也不会自己套自己。
  const scratch = scratchPath(path.basename(file));
  fs.mkdirSync(scratch, { recursive: true });
  const nth = open.briefs.filter((one) => one.scope === "segment" && one.segment === segment.id).length + 1;
  const guide = guideText("段 " + segment.id, segment.id, path.basename(file), path.basename(answerPath), scratch, nth);
  return {
    at,
    file,
    text,
    answerFile: answerPath,
    answerText: answerTemplate(segment, fresh),
    guideFile: base(n) + "-reviewer.md",
    guideText: guide,
    // 这一份清单要判的是哪几条：账本记下它，才说得清"冻结管的是谁"——
    // 列在里面的不能动，后来的照收。
    todo: fresh.map((task) => task.id),
  };
}


export function writeBrief(plan, brief) {
  fs.writeFileSync(plan.file, plan.text, "utf8");
  fs.writeFileSync(plan.guideFile, plan.guideText, "utf8");
  // 结论文件也在这时落地：三份一起交给审查者，谁少了都不算一对。
  fs.writeFileSync(plan.answerFile, plan.answerText, "utf8");
  return brief;
}

// 重出一份清单之前那一句：文件改坏了、丢了，还是这一段在上一份出门之后又动过。
// 它属于「该说什么」，和清单本身是同一件事，所以放在这里；命令面与面板都说这一份。
export const noticeOf = (notice, previous) =>
  ({
    stale: ["上一份清单(" + previous + ")写的那几条在它出门之后又动过：另出一份"],
    missing: ["上一份清单(" + previous + " · 角色包 · 结论文件)改过或丢了：另出一份，旧的那条账本记录留着（它回答不了这一段现在的事）"],
  })[notice] ?? [];

// 第三份起提一句：同一段反复出清单，通常是上一份没看清哪里不够，而不是这一段真的又变了。
// 只提示不拦——拦下来会让人去编理由，而不是去读上一份。
export const hintOf = (nth) =>
  nth >= 3 ? ["  提示 · 这一段已经出过 " + (nth - 1) + " 份清单：先看上一份的审查者点了哪几条，别从头再写一份"] : [];
