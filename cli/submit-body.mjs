// cli/submit-body.mjs
// 清单上的字 → 账本上的行。这份文件只回答一个问题：一份已经解析好的清单，
// 对着那一刻的账本，该落下哪些事件；落不下去时，第一句拒绝是什么。
//
// 纯的：不读盘、不写盘、不印话。--run 与期望由 verb 真跑，量到的改动、字节数、
// 内容指纹与跑出来的数都当参数传进来；拒绝的话当返回值交出去，由 verb 去印。
//
// 拒绝在 verb 里是一个副作用（印一行、置退出码、抛出）。移到这里之后，它仍在
// 同一个位置停下：本地抛一个哨兵，planEvents 把它收成 refusals[0]。路线一样，
// 只是出口换成了返回值——所以校验的先后与报错的那句话一个字都没动。

import { SEGMENT_MAX, segmentRoom, takingSegment } from "../core/policy/segment.mjs";
import { onTheSheet } from "../core/facts/task.mjs";
import { findStaleTasks } from "../core/stale.mjs";


// 顺序只有一个来源：条目在它那一节里的位置。把行上下挪一下，位置就变了；
// 不另设「先后：」这样的数——两处说顺序，早晚会打架。
// 先后只比"还没了结的条目"之间的相对次序。做完的、撤回的都沉在清单下半截：
// 它们一沉下去，后面每一条的"第几位"都会往前挪一格——按数字比，每交一条就要给
// 后面十条各落一条新的先后记录（这个账本里 542 条 task.order 对 138 条任务，
// 四倍于条目数，就是这么来的）。所以这里比的是次序本身：
//   清单里还没了结的那些号排成一列 → 拿账本里那一列现成的数字按顺序发下去。
// 次序没变，发下去的还是同一批数字，一条都不用落；真把两行上下调换，只有这两条
// 换到的数字不同——各落一条，其余一条不动。
const placeOf = (items, item) =>
  Math.max(
    1,
    items.filter(
      (one) => one.section === item.section && one.at <= item.at && (one.box === " " || one.box === "?"),
    ).length,
  );
// 新条目要一个数字：它在还没了结的条目里的位置；那个数字这一段已经有主时往后挪一格。
// 两处用同一个数字只会让读的人以为"这两条一样先"，真的先手由写下的次序定，不靠并列。
const freeSlot = (want, used) => {
  let n = want;
  while (used.has(n)) n += 1;
  used.add(n);
  return n;
};
const unfinishedIn = (items, section) =>
  items.filter((one) => one.section === section && (one.box === " " || one.box === "?"));
const orderPlan = (items, tasks, secIndex, segment) => {
  // 清单这一节里还没了结的条目，按文件顺序：已知的号在前，新条目先占个空位。
  const wanted = unfinishedIn(items, secIndex).map((item) => (item.box === "?" ? null : item.id));
  // "还没了结"就是还没动手的那一条：交过的、判过的、放弃的都沉在清单下半截，
  // 它们挪动不该改别人手上那一份先后。
  const live = tasks.filter((one) => (segment === undefined || one.segment === segment.id) && one.status === "todo");
  const pool = live.filter((one) => Number.isInteger(one.order)).map((one) => one.order).sort((a, b) => a - b);
  const known = wanted.filter((id) => id !== null && live.some((one) => one.id === id));
  // 账本里现在的次序：按 order 排，没有 order 的按号补在后面。
  const current = [...live].filter((one) => known.includes(one.id))
    .sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9) || a.id.localeCompare(b.id))
    .map((one) => one.id);
  const same = current.length === known.length && current.every((id, at) => id === known[at]);
  const assigned = new Map();
  if (same) {
    // 次序没变：每条沿用账本里那个数字，新条目排在它前面那条之后。
    for (const one of live) if (Number.isInteger(one.order)) assigned.set(one.id, one.order);
    return { assigned, changed: new Map(), renumber: null };
  }
  // 次序变了：把现成的数字按新次序整批发下去（空出来的数字原样留着，只在真变了的那几条上记账）。
  const changed = new Map();
  known.forEach((id, at) => {
    const want = pool[at] ?? at + 1;
    const has = live.find((one) => one.id === id)?.order ?? null;
    if (want !== has) changed.set(id, want);
    assigned.set(id, want);
  });
  return { assigned, changed, renumber: null };
};

// 交付记录里写着 196/196，而采到的是 195/196：那是抄来的数。
// 只比与总条数同一分母的那些对，逐文件的条数（109/109）不归它管。
// 比不过就返回那句话，由 verb 去拒——这里不印、不置退出码。
export const numbersRefusal = (item, observed) => {
  if (!observed || observed.tests === null) return null;
  const total = observed.pass + "/" + observed.tests;
  const pairs = [...item.claim.matchAll(/(\d+)\s*\/\s*(\d+)/gu)].map((one) => [Number(one[1]), Number(one[2])]);
  // 同一个分母的那一对必须与采到的分子一致：1/2 而报 2/2，说明这数是抄来的。
  for (const [pass, all] of pairs)
    if (all === observed.tests && pass !== observed.pass)
      return (
        item.id + " 的记录写着 " + pass + "/" + all + "，--run 采到的是 " + total +
          "：数字要在你要交的那份字节上跑出来，抄上一轮的数不行"
      );
  // 分母都不同的，也得有一处写着跑出来的那一对：没有就等于这条记录里根本没有这个数。
  if (!pairs.some(([pass, all]) => pass === observed.pass && all === observed.tests))
    return (
      item.id + " 的记录里没有一处写着 --run 跑出来的 " + total + "：数要在你要交的那份字节上跑出来；" +
        "这一条要是只跑了另一件事，就别加 --run，或者把两件都写上"
    );
  return null;
};

// 交付记录里写「这么一跑会看到那个」的，配一行 期望：命令 => 要看到的话，记账前真跑一遍。
// 说得出现象却跑不出来，那条记录就是假的——比事后被人对出来便宜。
// 读的是条目里那几行字，跑不跑是 verb 的事。
export const expectLines = (text) =>
  [...text.matchAll(/(?:^|[；;])\s*期望\s*[:：]\s*(.+?)\s*(?:=>|→)\s*(.+?)\s*$/gmu)].map((one) => ({ command: one[1], want: one[2] }));

// 拒绝的哨兵：只在 build 之内抛出，planEvents 一定接得住。不带 refused 标记——
// 万一漏出去，guard 会把它当成意外（印一行、非零退出），而不是当成已被拒绝而静默收下。
class PlanRefused {
  constructor(message) {
    this.message = message;
  }
}
const refuse = (message) => {
  throw new PlanRefused(message);
};

// 翻译本身。进：解析好的清单 + 那一刻的账本 + verb 量出来/跑出来的事实。
// 出：事件列表；中途被拒时抛 PlanRefused（由 planEvents 收成返回值）。
const build = (input) => {
  const { plan, session: one, firstNumber, surface, undoOf, observed, earlierRun, changed, bytes, sha, expectsOf } = input;
  const by = "agent";
  const specs = [];
  const said = plan.goal.startsWith("（还没写") ? "" : plan.goal;
  if (said && said !== (one.goal?.text ?? "")) specs.push({ k: "goal.set", s: one.id, text: said, by });
  if (plan.items.length === 0 && one.tasks.length === 0) refuse("清单里一条都没有：先写一条再 submit");
  const known = new Map(one.tasks.map((t) => [t.id, t]));
  // 清单的每一节是一个段：写了段号的落那一段，空着节的当场领一个新号（预备段）。
  // 收活只有一段：这一段之外的段只能记条目，交付要等它轮到。
  const bySection = new Map();
  const take = one.segments.find((seg) => seg.closedAt === null && seg.plannedAt === null) ?? null;
  // 同一批里新开的段也要占号：doc0 还没被这一批改过，只看它会开出两个同号的段。
  let topNumber = one.segments.reduce((top, seg) => Math.max(top, Number(seg.id.split(".").pop()) || 0), 0);
  const sectionTarget = (item) => {
    if (bySection.has(item.section)) return bySection.get(item.section);
    const title = String(item.sectionTitle ?? "").trim();
    let id;
    if (title) {
      if (!one.segments.some((seg) => seg.id === title))
        refuse("清单里写的 ## 段 " + title + " 账本里没有：新的一段写成空标题的 ## 段，submit 时领号");
      const home = one.segments.find((seg) => seg.id === title);
      if (home.closedAt !== null) refuse("段 " + title + " 已经关闭：新条目进不去，另开一段写");
      // 在审（或等判决）的段**照收新条目**：冻结管的是"手上那一份清单里列的条目"
      // 不能交付、不能撤回；新加的一条不在那一份里，它进的是下一份清单。
      // 以前把新条目也挡在外面，结果是每有一笔临时活就得多开一段。
      id = title;
    } else if (take && ![...bySection.values()].includes(take.id)) {
      // 空标题的第一节就是现在收活的那一段：草稿里它本来写着段号，
      // 手写一份没写号时按"手上那一段"理解，不然一条活都落不下去。
      // 前面已经认领过它的话，再一个空节就是新的一段。
      // 同样：手上这一段在审也照收新条目（它们进下一份清单）。
      id = take.id;
    } else {
      topNumber += 1;
      id = one.id + "." + topNumber;
      specs.push({ k: "segment.plan", s: one.id, segment: id });
    }
    // 一段装不下太多：段是被一起审的那一批，大到一次读不完，清单就没人真读。
    // 到了上限，新的一条另起一节（空标题的 ## 段），submit 时自己开下一段。
    const already = one.tasks.filter((task) => task.segment === id && task.status !== "dropped").length;
    const home = one.segments.find((seg) => seg.id === id);
    if (home && segmentRoom(one, home) && already >= SEGMENT_MAX)
      refuse(
        id + " 已经有 " + already + " 条（一段最多 " + SEGMENT_MAX + " 条）：这一条写在这一节之后另起一个空标题的 ## 段，submit 时直接开下一段；" +
          "段是审查的单位，大到一次读不完，清单就没人真读了",
      );
    bySection.set(item.section, id);
    return id;
  };
  const mentioned = new Set();
  // 先把各节对应的段定下来（该领号的先领）：条目按文件顺序落，而 改到下一段 依赖
  // "下一段已经排好"，所以段的声明必须走在条目前面。每一节都排在队里——哪怕它只印着
  // 历史条目（那一节对上的是已经关闭的段，从此不再认领"现在收活的那一段"）。
  for (const sec of plan.sections) {
    const takes = plan.items.some((item) => item.section === sec.index && item.box === "?");
    const title = String(sec.title ?? "").trim();
    if (title && !takes) {
      if (!bySection.has(sec.index) && one.segments.some((seg) => seg.id === title)) bySection.set(sec.index, title);
      continue;
    }
    if (!title && !takes) continue;
    sectionTarget({ section: sec.index, sectionTitle: sec.title });
  }
  // 先后按段算：同一段里谁在谁前面是段内的事，跨段不互相影响（已关闭的段不再改）。
  // 数字由账本自己发：清单改动了次序，先算清楚这一节该发哪一批数字，再逐条比对。
  const usedOrders = new Set(
    one.tasks.filter((task) => task.status === "todo" && Number.isInteger(task.order))
      .map((task) => task.order),
  );
  const planOf = new Map();
  for (const id of new Set(bySection.values())) {
    const seg = one.segments.find((seg) => seg.id === id);
    // 清单这一节的序号也在里面：段与节不是一回事（段是账本上的，节是文件里的）。
    const sec = plan.sections.find((one) => bySection.get(one.index) === id) ?? null;
    planOf.set(id, orderPlan(plan.items, one.tasks, sec ? sec.index : -1, seg));
  }
  let seq = firstNumber;
  for (const item of plan.items) {
    if (item.box === "?") {
      if (!item.criteria) refuse("第 " + item.at + " 行是新条目，但没有写一行 标准：——没有标准就不算一件事");
      // 来自议题的条目：只认已经锁定出口的议题。没立过、没出口的写不进去——
      // 否则"从哪来"就成了一句随手指的一句话，议题那边也永远不知道自己出口了什么。
      if (item.topic !== undefined) {
        const home = (one.topics ?? []).find((one) => one.id === item.topic);
        if (!home) refuse("第 " + item.at + " 行写的是来自：" + item.topic + "，账本里没有这个议题——先 deed topic 立它");
        if (home.state !== "released")
          refuse("第 " + item.at + " 行写的是来自：" + item.topic + "，这个议题还" +
            (home.state === "draft" ? "没成立" : "没锁定出口") +
            "：等你在面板上按过出口那一下，它才能拆成任务");
      }
      const id = "T" + seq;
      seq += 1;
      specs.push({
        k: "task.add", s: one.id, id, title: item.title, criteria: item.criteria, files: [],
        source: item.source ?? null,
        ...(item.topic === undefined ? {} : { topic: item.topic }),
        segment: sectionTarget(item),
        order: freeSlot(placeOf(plan.items, item), usedOrders),
      });
      mentioned.add(id);
      continue;
    }
    if (item.box === "x" && !item.id)
      refuse(
        "第 " + item.at + " 行勾上了却没有编号：一次 submit 不能既新增又交付——先把条目写成任务，做完再勾上交",
      );
    const task = known.get(item.id);
    if (!task) refuse("第 " + item.at + " 行的 " + item.id + " 账本里没有：新条目写成 - ? 标题，submit 时领号");
    mentioned.add(item.id);
    // 标题是能改的：把黑话换成人话，落一条 task.title，旧说法留在账本历史里。
    // 标准不能改：做法变了就新开一条，旧的说清为什么不做了。
    if (item.title && item.title !== task.title) specs.push({ k: "task.title", s: one.id, id: item.id, title: item.title });
    // 位置是能改的：把行挪个地方再 submit，就落一条 task.order。
    // 位置在段内算，不跨段——同段里谁先做是一件事，跨段是另一件事。
    // 已封存的段里的条目不再改：那一段的事实已经定下来了，事后重排只是噪音。
    const home = one.segments.find((seg) => seg.id === task.segment);
    const wanted = home && home.closedAt === null ? (planOf.get(task.segment)?.assigned.get(item.id) ?? null) : null;
    if (wanted !== null && wanted !== (task.order ?? null)) specs.push({ k: "task.order", s: one.id, id: item.id, order: wanted });
    if (item.criteria && item.criteria !== task.criteria) {
      // 标准能改的只有一种情形：它已经与今天的命令面对不上（写的是删掉的动词或开关）。
      // 那时照它敲只会撞上「不认这个开关」，还不知道该怀疑标准本身——改成今天说得通的
      // 那句话，并写清为什么。其余时候标准仍不改：做法变了就新开一条，把旧的说不做。
      const gone = findStaleTasks([task], one.segments, surface).filter((one) => one.id === task.id);
      if (gone.length === 0)
        refuse(
          item.id +
            " 的标准和账本不一样，但它引用的命令与开关今天都还在：清单不改已经写下的标准；做法变了就新开一条，把旧的那条说清为什么不做",
        );
      if (!item.why)
        refuse(
          item.id + " 要改正标准（" + gone.map((one) => one.ref).join("、") + " 已经不在命令面上），但没有写一行 理由：——改一句话也得说清为什么",
        );
      specs.push({ k: "task.criteria", s: one.id, id: item.id, criteria: item.criteria, why: item.why });
    }
    // 依据是能补的：写清出处，落一条 task.context，不动标题/标准/状态。
    // 这正是"事后给老任务补上下文"的正路——不必伪造工作区改动，也不改写历史。
    const context = {};
    if (item.source !== undefined && item.source !== (task.source ?? null)) context.source = item.source;
    if (Object.keys(context).length > 0) specs.push({ k: "task.context", s: one.id, id: item.id, ...context });
    if (item.box === "~") {
      if (task.status === "dropped") continue;
      if (!item.why) refuse(item.id + " 要放弃，但没有写一行 理由：——放弃是账本里的一件事实，得说清为什么");
      specs.push({ k: "task.drop", s: one.id, id: item.id, why: item.why });
      continue;
    }
    // 这一段送审之后不再收活：没做的条目写一行 改到下一段： 就落到下一段。
    // 这里不能看清单画的那个勾：清单给自己交过的条目画的就是 [x]，按勾判会让
    // 这一行被当成"没变化"静默吞掉——用户写了 改到下一段：，得到的却是一句"没有要落的改动"。
    // 改到下一段只对还没动手的条目成立。
    if (item.carry) {
      if (task.status !== "todo")
        refuse(
          item.id +
            " 已经交过（" +
            task.status +
            "）：交付过的条目不能改到下一段——要重做就在这一段重交，要换说法就新开一条",
        );
      specs.push({ k: "task.carry", s: one.id, id: item.id });
      continue;
    }
    // 已经改到下一段的条目要拿回来：把它写回"收活的那一节"、去掉 改到下一段：，
    // 再写一行 理由：。改到下一段是决定，不是判决——它得有回头路。
    {
      const take = takingSegment(one);
      const home = one.segments.find((seg) => seg.id === task.segment);
      const landed = bySection.get(item.section) ?? null;
      // 只认"还没被谁审过"的段：拿回一条会让那一段的清单/结论对不上它当时的样子。
      const untouched =
        home &&
        !(one.briefs ?? []).some((brief) => (brief.segment ?? null) === home.id) &&
        !one.reviews.some((review) => review.segment === home.id);
      if (take && task.segment !== take.id && home && home.closedAt === null && untouched && landed === take.id) {
        if (!item.why)
          refuse(item.id + " 要从 " + task.segment + " 拿回 " + take.id + "：写一行 理由：——撤回一条改到下一段得说清为什么");
        specs.push({ k: "task.uncarry", s: one.id, id: item.id, to: take.id, why: item.why });
        continue;
      }
    }
    // 放弃过的条目能撤回：撤回是一条新事实（task.undo），撤回来它回到未做，
    // 同一批再勾上就是重新交付。没有 理由： 的撤回转不成一条能读的事实。
    if (task.status === "dropped") {
      if (!item.why)
        refuse(item.id + " 已经放弃过：要撤回来接着做，把它写回 - [ ] 并在下面写一条 理由：——撤回一条放弃得说清为什么");
      specs.push({ k: "task.undo", s: one.id, id: item.id, why: item.why, by });
    }
    if (item.box === "x") {
      // 判过（accepted）的条目在清单里也是勾着的：它已经交过、也有人判过，
      // 再交一次既没有意义，也会撞上「已关闭的段不能再改」。
      // 但已经交付过的条目再勾一次不是在说"交过了"，而是在试"再交一版"——
      // 那种尝试要看这一段冻没冻：冻着就当场拒（在审 / 等你判决），没冻就说清先撤回。
      if (task.status === "done" || task.status === "accepted") {
        // 清单是重印的：勾着、交付那句话和账本里最后一条一模一样——那不是"再交一版"，
        // 是清单在重画事实，照旧跳过。
        const recorded = task.evidence.at(-1)?.claim ?? null;
        if (item.claim === recorded) continue;
        const session = one;
        const home = session.segments.find((seg) => seg.id === task.segment);
        // 冻结管的是"手上那份清单里列的条目"（core/fold.mjs 的 onTheSheet）：
        // 审查者正在读的那些字节不能在他眼下换掉，别的条目照收。
        if (home && onTheSheet(session, task.segment, task.id))
          refuse(
            home.verdict === "pass"
              ? task.segment + " 审查通过了、等你判决：这一段先冻着，判过之后才收新的交付（判决在面板上按）"
              : task.segment + " 的清单已经发出去、还没人回答：这一段在审，不能交付（要改先把清单撤回：deed review --segment " + task.segment + ' --withdraw --why "…"）',
          );
        refuse(
          item.id + " 已经交付过" + (task.status === "accepted" ? "、也判过" : "") +
            "：要在这一条上再交一版，先把它取消勾选并写一行 理由：——撤回一条交付得说清为什么",
        );
      }
      const take = takingSegment(one);
      const home = one.segments.find((seg) => seg.id === task.segment);
      // 新条目只要不在手上那份清单里，冻结就管不着它——它进的是下一份清单。
      if (task.status === "todo" && home && onTheSheet(one, task.segment, task.id))
        refuse(
          task.segment + " 的清单已经发出去、这一条也在那一份里：先等结论（或者把清单撤回再改）" +
            "，别让审查者读的字节在他眼下换掉",
        );
      if (!take || (home && home.plannedAt !== null && take.id !== task.segment))
        refuse(
          item.id + " 在段 " + task.segment + " 里，轮到它的那一段还没开" +
            (take ? "（现在收活的是 " + take.id + "：它判过、关闭之后这一段才接过活）" : "") +
            "：清单上这一节是排好的下一段，它只记条目，交付等轮到再做",
        );
      if (!item.claim) refuse(item.id + " 勾上了，但没有写一行 交付：——勾上就是交付，得写清跑了什么、结果几比几");
      // 一条交付总要指着点什么，否则就是一条谁也核不了的空话。指着什么有两种：
      //   1. 这一批真的量到了改动（改了一个文件、或删了一个文件——删也算动）；
      //   2. 或者这条记录自己带着当场能跑出来的现象（期望：命令 => 要看到的话），
      //      记账前刚真跑过、跑出来了。
      // 第二种是给"能力已经在、只是没有字节可改"的条目留的路：它比伪造一次改动诚实，
      // 也比"只能放弃"多一条出路。
      const provesItself = (expectsOf.get(item.id) ?? []).length > 0;
      if (changed.length === 0 && !provesItself)
        refuse(
          item.id +
            " 勾上了，但这一批没有量到任何改动，记录里也没有一条当场能跑出来的 期望：——交付总得指着点什么：" +
            "要么先真的动过一个文件，要么在 交付： 后面写一行 期望：<命令> => <要看到的话>，它会当场跑一遍",
        );
      specs.push({
        k: "task.done",
        s: one.id,
        id: item.id,
        evidence: item.claim,
        by,
        // run 记下这次数的出处：同一份字节上跑过一次就带着那次指纹与时刻，
        // 复用的说明白它复用的是哪一次——复制来的数字和"同一份字节上的真跑"要分得开。
        ...(observed
          ? {
              run: {
                command: observed.command,
                exit: observed.exit,
                tests: observed.tests,
                pass: observed.pass,
                fail: observed.fail,
                fingerprint: observed.fingerprint,
                at: observed.at,
                ...(observed.at === earlierRun?.at ? { reused: true } : {}),
              },
            }
          : {}),
        ...((expectsOf.get(item.id) ?? []).length > 0 ? { expects: expectsOf.get(item.id) } : {}),
        files: changed.map((one) => ({ path: one })),
        changed,
        bytes,
        sha,
      });
      continue;
    }
    if (task.status === "done") {
      if (!item.why) refuse(item.id + " 的勾去掉了，但没有写一行 理由：——撤回一条交付得说清为什么");
      const undoes = undoOf(task);
      specs.push({
        k: "task.undo", s: one.id, id: item.id, why: item.why, by,
        ...(undoes === null ? {} : { undoes }),
      });
      continue;
    }
    if (item.later) {
      if (task.status === "deferred") continue;
      specs.push({ k: "task.defer", s: one.id, id: item.id, why: item.later });
    }
  }
  // 写了 理由： 却没有任何事件可落的行：按条回一句。静默收下等于把人说的话吞掉，
  // 只回一句"没有要落的改动"又让人不知道该去哪找那一条。
  for (const item of plan.items) {
    if (!item.why) continue;
    if (specs.some((spec) => spec.id === item.id)) continue;
    // 放弃/延后过的条目，清单上那行 理由：/延后： 是账本印出来的事实，不是新说的话。
    const was = known.get(item.id);
    if (was && (was.status === "dropped" || was.status === "deferred")) continue;
    refuse(
      item.id + " 没有改到下一段，也没有交付或放弃可撤回：这行 理由： 没有可撤的东西" +
        (item.box === "x" ? "（勾着的条目：交付要写 交付：，撤回要把它改回 - [ ]）" : ""),
    );
  }
  // 一次只做一件事：一次 submit 只收一条交付。同一批里落下好几条，改动的归属
  // 就分不出来（工作区只量了一次差），账本上只能写「这几条共用一份差」——
  // 那是替读账本的人猜。做完一条就勾一条，是这里的规矩，也是它的用法。
  const dones = specs.filter((spec) => spec.k === "task.done");
  if (dones.length > 1)
    refuse(
      "这一批勾了 " + dones.length + " 条交付（" + dones.map((one) => one.id).join("、") + "）：一次只交一条——" +
        "先交此刻在做的那一条（deed state 说是 " + dones[0].id + "），写完 交付： 提交一次，再做下一条。" +
        "账本一个字都没动",
    );
  // 已关闭的段不在这份文件里（它们的事实全在账本上）：缺不等于"消失"。
  // 只有还没关闭的那几段，条目不许自己不见。
  const open = new Set(one.segments.filter((seg) => seg.closedAt === null).map((seg) => seg.id));
  const gone = one.tasks.filter((t) => !mentioned.has(t.id) && t.status !== "dropped" && open.has(t.segment));
  if (gone.length > 0)
    refuse(
      "清单里少了 " + gone.map((t) => t.id).join("、") + "：还没关闭的段里，账本有的条目不能自己消失——不做了就写成 - [~] " +
        gone[0].id + " " + gone[0].title + "，再加一行 理由：",
    );
  return specs;
};

// 唯一的出口：清单 + 账本快照 进，{ events, refusals } 出。被拒时 events 是空表——
// 整批本来就一个字都不许落，verb 拿 refusals[0] 去 fail，先后与文案都是原来那一句。
export function planEvents(input) {
  try {
    return { events: build(input), refusals: [] };
  } catch (err) {
    if (err instanceof PlanRefused) return { events: [], refusals: [err.message] };
    throw err;
  }
}
