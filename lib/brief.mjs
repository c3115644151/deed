import fs from "node:fs";


import path from "node:path";

import { reproducible, tasksIn } from "../core/policy/task.mjs";

import { settledSince } from "../core/policy/review/settled-result.mjs";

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
// 它们各自的路径与生成时刻——换掉其中任何一份，落结论时会看出来。
function guideText(subject, target, briefName, scratch, nth = 1) {
  const verdict = "deed review --segment " + target;
  return [
    "# 审查者 · " + subject,
    "",
    "你要回答一件事：这一段交付的活，够不够得上它自己写的标准。",
    "清单在同目录（" + briefName + "）。你判的是清单上那几条，不是整个项目。",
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
    "每条任务都写了做完的标准。先把标准读完再动手——先看代码会让人替作者找理由。",
    "",
    "## 不信交付记录，逐条复跑",
    "",
    "交付记录是作者自己写的。它说跑了测试，你就跑一遍；它说接口返回 200，你就发一次请求；",
    "它说读了哪个文件，你就打开看。跑不动、跑出来不一样，就是没达成；跑不动又说不清原因，写无法判断。",
    "",
    "## 每条标准给一个判断",
    "",
    "达成 / 未达成 / 无法判断，各配一句依据：命令、输出、文件:行。没有依据的判断，",
    "后面接手的人只能把活重做一遍才知道你说得对不对。",
    "",
    "## 往边界上探",
    "",
    "标准通常只说正常路径。至少试一次：空输入、重复调用、越界值、失败路径、两个入口写同一份数据、",
    "并发时谁先落盘。真问题大多在作者演示的那条路之外。",
    "",
    "## 发现怎么写",
    "",
    "结论（哪条标准没过）+ 为什么（看到的实际行为，不是推测）+ 依据在哪（命令、输出、文件:行）",
    "+ 怎么改（一句话）。四条齐了，写的人不用回来问你。",
    "",
    "## 结论怎么落",
    "",
    "全部达成：",
    "",
    "    " + verdict + " --verdict pass",
    "",
    "pass 只是把结论落在账本上：段早就由它自己的活关上了（§17.3），结论不锁段、不挡签收。",
    "",
    "有没达成的：",
    "",
    "    " + verdict + " --verdict fail --rework T1,T2 \\",
    "      --why \"一句话总结\" --finding \"…\" --finding \"…\"",
    "",
    "被点名的条目回到未做（交付记录退回），其余保持交付；这一段不关闭，补完再交再审。",
    "",
    "## 你怎么动手",
    "",
    "可以跑任何命令：跑测试、发请求、读文件、把整个工作区复制到临时区做破坏性实验。",
    "临时区（清单发出去时开的，落结论时连同里面的一切一起删掉）：",
    "",
    "    " + scratch + "",
    "",
    "- 在那里造夹具、改一处判断看用例是否真红、跑损坏的数据——随便。",
    "- 仓库里的东西一个字节都别动：这一段已经冻结在审，你改了这一段的东西，这份清单就不再是现在这一段，",
    "  结论也落不下来（重放会按当时的字节逐条点名）。要改，是作者的事：他得先撤回这份清单。",
    "- 别改账本（`.deed/`）：谁说了什么、谁判的，是别人读你的依据。",
    "- 不能提交：审查不是改这一期，提交会把你的过程材料留进项目历史，也让后面的人以为那是作者的活。",
    "- 别替作者修：发现写清楚就够了，改是他下一次交付的事。",
    "",
    "每条结论与发现都要配复现路径：命令加实际输出，或 文件:行。没有复现路径的发现，",
    "读的人只能重做一遍才知道你说得对不对。",
    "",
    "这份角色包和清单的路径一起记进了账本（review.brief）：账本记的是它们在哪，不比字节——",
    "改了其中任何一份，账本看得出来吗？看不出来。落结论只看它们还在不在。",
    "",
  ].join("\n");
}

// 一条任务在清单上的样子。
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
      // † 标记只是说法的那种交付：它在开头的读法里已经解释过一次，逐条重复是噪音。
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

export function planBrief(root, open, segment, at) {
  const p = ensureDirs(root);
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
  const text = [
    "# 审查清单 · " + segment.id,
    "",
    "会话 " + open.id + " · 段 " + segment.id + " · " + tasks.length + " 条 · 生成于 " + stamp0(at),
    "",
    // 读法只说一次：后面每条再重复，读的人要先跳过五十九行一样的字才看到要判的东西。
    "读法：每条只有「标准」与「交付」是要判的。† 的交付没有配可核的命令" +
      (bare > 0 ? "（这一份里 " + bare + " 条）" : "") +
      "，那句话可以是真的，但账本里没有东西能核它——要信就自己跑一遍。",
    "跑过／核过 的数字与输出是记账那一刻跑出来的：今天再看可能已经不对，你要用就当场重跑。",
    "",
    // 上一份结论点了哪几条：这一份是接着它写的，抬头得说清接的是哪一句，
    // 否则审查者只能自己翻账本（翻到的还是作者自述）。
    ...previousRound(open, segment),
    "## 要审的任务",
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
    "对每条标准看交付够不够证明它达成；只看这一段，不替它补未来的事。逐条写判定（--result T1=met），"
      + "pass 要求每条都有；具体问题写 --finding，带位置。",
    "",
    "结论：deed review --segment " + segment.id + " --verdict pass|fail --finding \"<哪几条不行>\"（角色包里有完整写法）。",
    "",
  ].join("\n");
  const base = (n) => path.join(p.review, segment.id + "-" + fileStamp(at) + (n === 1 ? "" : "-" + n));
  let n = 1;
  let file = base(n) + ".md";
  // 清单和角色包同名成对：两份都是这一份交给审查者的清单，谁少了都不算一对。
  while (fs.existsSync(file) || fs.existsSync(base(n) + "-reviewer.md")) {
    n += 1;
    file = base(n) + ".md";
  }
  // 审查者的临时区：清单发出去时开，结论落地时删。它不属于工作区，也不进账本——
  // 开在仓库外（名字由这份清单的文件名定），把整个工作区复制进去也不会自己套自己。
  const scratch = scratchPath(path.basename(file));
  fs.mkdirSync(scratch, { recursive: true });
  const nth = open.briefs.filter((one) => one.scope === "segment" && one.segment === segment.id).length + 1;
  const guide = guideText("段 " + segment.id, segment.id, path.basename(file), scratch, nth);
  return {
    at,
    file,
    text,
    guideFile: base(n) + "-reviewer.md",
    guideText: guide,
    // 这一份清单要判的是哪几条：账本记下它，才说得清"冻结管的是谁"——
    // 列在里面的不能动，后来的照收。
    todo: fresh.map((task) => task.id),
  };
}


// 期审的角色包：它判的不是一条条标准（那些在段里已经判过），是这一期做成的样子。
function periodGuideText(session, briefName, scratch) {
  return [
    "# 审查者 · 这一期 " + session.id,
    "",
    "你要回答的不是「这一段对不对」，而是两件更高一层的事：",
    "这一期**做成的样子**对不对得上它自己写的目的；**各段之间**说不说得通。",
    "清单在同目录（" + briefName + "）。段里每条标准的判定已经做过、结论在案，不必重判——",
    "重判一遍等于把别人的工作重做，也让「谁判了什么」变成两处都能改的事。",
    "",
    "## 你判什么",
    "",
    "1. 目的那句在账本上成立吗：这一期真的做成了它写的那件事，还是只把条目勾完了？",
    "2. 各段之间一致吗：同一件事在两段里是不是两种做法、留下两套说法；后面段的取舍推翻了前面段的结论？",
    "3. 欠下的东西说清了吗：放弃有理由、延后有原因；有没有一段的结论本身就建立在一个已经不成立的前提上。",
    "",
    "## 你怎么动手",
    "",
    "可以在仓库外的临时区（" + scratch + "）里造夹具、复制整个工作区做破坏性实验；",
    "仓库内一个字节都不要改：不改源码、不改测试、不改账本、不提交。",
    "每条结论都要配复现路径：命令 + 实际输出，或 文件:行。",
    "",
    "## 你怎么落结论",
    "",
    "- 通过：deed review --all --verdict pass",
    "- 不合格：deed review --all --verdict fail --rework S02.7,S02.9 --why \"一句话总结\"",
    "  点名的是段号：哪一段的前提不成立了，就退回那一段——段里的条目由那一段的审查者点名。",
    "- 具体问题写成 --finding，逐条带位置。",
    "",
    "",
  ].join("\n");
}

// 期审清单：列的是这一期的目的、各段结局、还挂着的东西。
export function planWhole(root, session, at) {
  const p = ensureDirs(root);
  const verdicts = new Map(
    session.reviews.filter((one) => one.voidedAt === null && one.scope !== "session").map((one) => [one.segment, one]),
  );
  const segLine = (segment) => {
    const review = verdicts.get(segment.id) ?? null;
    const count = tasksIn(session, segment).length;
    if (review)
      return "- " + segment.id + " · " + (review.verdict === "pass" ? "审查通过" : "审查不合格") + " · " + review.by + " · " +
        stamp0(review.at) + " · " + count + " 条" +
        (review.findings.length > 0 ? " · " + review.findings.length + " 条发现" : "") +
        (review.rework.length > 0 ? " · 退回 " + review.rework.join("、") : "");
    // 封存的理由写在账本上（sealedWhy）。别替它编一句"审查设置说这一段不用审"：
    // 有的段是"没有可审的活"封的，那句话就是假的。
    if (segment.sealedBy)
      return "- " + segment.id + " · 封存 · " + segment.sealedBy + " · " + stamp0(segment.closedAt) + " · " + count + " 条" +
        (segment.sealedWhy ? " · 凭什么：" + segment.sealedWhy : "");
    return "- " + segment.id + " · 没有结论 · " + count + " 条";
  };
  const findings = session.segments.flatMap((segment) => {
    const review = verdicts.get(segment.id);
    if (!review || review.findings.length === 0) return [];
    return ["", "  " + segment.id + " 的发现（" + review.by + "）", ...review.findings.map((one) => "  - " + one)];
  });
  const carried = session.tasks
    .filter((task) => task.status === "deferred" || task.status === "dropped")
    .map((task) => "- " + task.id + " · " + (task.status === "deferred" ? "延后" : "放弃") + " · " + task.title + "：" +
      (task.deferredWhy ?? task.droppedWhy ?? "没有写理由"));
  // 欠下的东西有两类：放弃/延后的条目，和还没答案的问题（未定那几格）。
  // 只列前一类时，这一期自己开着的 O 号在期审清单上一个字都没有——
  // 审查者判「欠下的东西说清了吗」时看不到它们（S03 第一份就是这样被判的）。
  const opens = (session.opens ?? [])
    .filter((one) => one.resolvedAt === null)
    .map((one) => "- 未定 · " + one.id + " · " + one.text + "（卡在：" + (one.stuck ?? "没写") + "）");
  const pending = [...carried, ...opens];
  const nth = session.briefs.filter((one) => one.scope === "session").length + 1;
  const text = [
    "# 期审清单 · " + session.id + " · 第 " + nth + " 份",
    "",
    "会话 " + session.id + " · " + session.segments.length + " 段 · 生于 " + stamp0(at),
    "",
    "## 这一期要做成什么",
    "",
    session.goal ? "- " + session.goal.text + "（" + session.goal.by + " · " + stamp0(session.goal.at) + "）" : "- 还没有写下这一期要做成什么",
    "",
    "## 各段的结局",
    "",
    ...session.segments.map(segLine),
    "",
    "## 还挂着的",
    "",
    ...(pending.length > 0 ? pending : ["- 没有放弃、延后或未定的东西"]),
    "",
    "## 怎么审",
    "",
    "1. 判的是这一期做成的样子，不是段里每条标准（那些已经判过，见上）。",
    "2. 看各段之间说不说得通：同一件事两种做法、两套说法、后一段推翻前一段的前提。",
    "3. 结论：deed review --all --verdict pass|fail；不合格点名段号 --rework S02.7。",
    "",
    "这份文件已经记进账本（review.brief）：账本记的是它的路径，不是它的字节——落了结论之后它就该原样留着，后面的人才看得出当时判的是哪一份。",
    "",
  ].join("\n");
  const base = (n) => path.join(p.review, session.id + "-period-" + fileStamp(at) + (n === 1 ? "" : "-" + n));
  let n = 1;
  let file = base(n) + ".md";
  while (fs.existsSync(file) || fs.existsSync(base(n) + "-reviewer.md")) {
    n += 1;
    file = base(n) + ".md";
  }
  const scratch = scratchPath(path.basename(file));
  fs.mkdirSync(scratch, { recursive: true });
  const guide = periodGuideText(session, path.basename(file), scratch);
  return {
    at,
    file,
    text,
    guideFile: base(n) + "-reviewer.md",
    guideText: guide,
  };
}

export function writeBrief(plan, brief) {
  fs.writeFileSync(plan.file, plan.text, "utf8");
  fs.writeFileSync(plan.guideFile, plan.guideText, "utf8");
  return brief;
}

// 重出一份清单之前那一句：文件改坏了、丢了，还是这一段在上一份出门之后又动过。
// 它属于「该说什么」，和清单本身是同一件事，所以放在这里；命令面与面板都说这一份。
export const noticeOf = (notice, previous) =>
  ({
    stale: ["上一份清单(" + previous + ")写的那几条在它出门之后又动过：另出一份"],
    missing: ["上一份清单(" + previous + " 与角色包)改过或丢了：另出一份，旧的那条账本记录留着（它回答不了这一段现在的事）"],
  })[notice] ?? [];

// 第三份起提一句：同一段反复出清单，通常是上一份没看清哪里不够，而不是这一段真的又变了。
// 只提示不拦——拦下来会让人去编理由，而不是去读上一份。
export const hintOf = (nth) =>
  nth >= 3 ? ["  提示 · 这一段已经出过 " + (nth - 1) + " 份清单：先看上一份的审查者点了哪几条，别从头再写一份"] : [];
