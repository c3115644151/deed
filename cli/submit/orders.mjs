// cli/submit/orders.mjs
// 这一段里的先后怎么发号。这份文件只回答这一个问题：清单的行序变了，
// 哪几条要落一条新的先后记录，数字从哪儿来。
//
// 纯的：账本里那一列现成的数字是参数，不读盘。

// 顺序只有一个来源：条目在它那一节里的位置。把行上下挪一下，位置就变了；
// 不另设「先后：」这样的数——两处说顺序，早晚会打架。
// 先后只比"还没了结的条目"之间的相对次序。做完的、撤回的都沉在清单下半截：
// 它们一沉下去，后面每一条的"第几位"都会往前挪一格——按数字比，每交一条就要给
// 后面十条各落一条新的先后记录（这个账本里 542 条 task.order 对 138 条任务，
// 四倍于条目数，就是这么来的）。所以这里比的是次序本身：
//   清单里还没了结的那些号排成一列 → 拿账本里那一列现成的数字按顺序发下去。
// 次序没变，发下去的还是同一批数字，一条都不用落；真把两行上下调换，只有这两条
// 换到的数字不同——各落一条，其余一条不动。
export const placeOf = (items, item) =>
  Math.max(
    1,
    items.filter(
      (one) => one.section === item.section && one.at <= item.at && (one.box === " " || one.box === "?"),
    ).length,
  );
// 新条目要一个数字：它在还没了结的条目里的位置；那个数字这一段已经有主时往后挪一格。
// 两处用同一个数字只会让读的人以为"这两条一样先"，真的先手由写下的次序定，不靠并列。
export const freeSlot = (want, used) => {
  let n = want;
  while (used.has(n)) n += 1;
  used.add(n);
  return n;
};
const unfinishedIn = (items, section) =>
  items.filter((one) => one.section === section && (one.box === " " || one.box === "?"));
export const orderPlan = (items, tasks, secIndex, segment) => {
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

// 先后按段算：同一段里谁在谁前面是段内的事，跨段不互相影响（已关闭的段不再改）。
// 数字由账本自己发：清单改动了次序，先算清楚这一节该发哪一批数字，再逐条比对。
export const placeOrders = (ctx) => {
  const { plan, one, bySection } = ctx;
  ctx.usedOrders = new Set(
    one.tasks.filter((task) => task.status === "todo" && Number.isInteger(task.order))
      .map((task) => task.order),
  );
  for (const id of new Set(bySection.values())) {
    const seg = one.segments.find((seg) => seg.id === id);
    // 清单这一节的序号也在里面：段与节不是一回事（段是账本上的，节是文件里的）。
    const sec = plan.sections.find((one) => bySection.get(one.index) === id) ?? null;
    ctx.planOf.set(id, orderPlan(plan.items, one.tasks, sec ? sec.index : -1, seg));
  }
};
