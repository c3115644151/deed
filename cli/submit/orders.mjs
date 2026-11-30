// cli/submit/orders.mjs
// 这一段里的先后怎么发号。这份文件只回答这一个问题：清单的行序变了，
// 哪几条要落一条新的先后记录，数字从哪儿来。
//
// 纯的：账本里那一列现成的数字是参数，不读盘。
//
// 顺序只有一个来源：条目在它那一节里的位置。把行上下挪一下，位置就变了；
// 不另设「先后：」这样的数——两处说顺序，早晚会打架。
//
// 号是**稀疏**的（1, 2, 1024, 2048…）：挪一条、插一条，都在前后两条之间取中点，
// 只落那一条的记录。从前是密集发号（1..N），挪一条就把它后面所有人重发一遍——
// 这个账本的 1563 条 task.order 对 71 条任务，平均每条被发了 22 次，就是这么来的。
// 空隙用完（相邻两条的号只差 1）时整段按 STEP 放大一次：一次性代价，之后又能只挪一条。
export const STEP = 1024;

// 新条目要的号：落在清单里前一条与后一条的号之间。两处用同一个数字只会让读的人
// 以为「这两条一样先」；真的先手由写下的次序定，不靠并列。
export const between = (left, right) => {
  if (right === null || right === undefined) return left + STEP;
  if (right - left < 2) return null;
  return left + Math.floor((right - left) / 2);
};

export const placeOf = (items, item) =>
  Math.max(
    1,
    items.filter(
      (one) => one.section === item.section && one.at <= item.at && (one.box === " " || one.box === "?"),
    ).length,
  );

// 新条目此刻还不在账本里：它前后的号只能从清单里那些已经在这里的条目身上问。
export const slotFor = (ctx, item) => {
  const { plan, one, known } = ctx;
  const here = plan.items.filter(
    (one) => one.section === item.section && (one.box === " " || one.box === "?") && one.at !== item.at,
  );
  const before = [...here].reverse().find((one) => one.at < item.at && known.has(one.id));
  const after = here.find((one) => one.at > item.at && known.has(one.id));
  const left = before ? (known.get(before.id).order ?? 0) : 0;
  const right = after ? (known.get(after.id).order ?? null) : null;
  return between(left, right) ?? left + 1;
};
const unfinishedIn = (items, section) =>
  items.filter((one) => one.section === section && (one.box === " " || one.box === "?"));

export const orderPlan = (items, tasks, secIndex, segment) => {
  // 清单这一节里还没了结的条目，按文件顺序：已知的号在前，新条目先占个空位。
  const wanted = unfinishedIn(items, secIndex).map((item) => (item.box === "?" ? null : item.id));
  // "还没了结"就是还没动手的那一条：交过的、判过的、放弃的都沉在清单下半截，
  // 它们挪动不该改别人手上那一份先后。
  const live = tasks.filter((one) => (segment === undefined || one.segment === segment.id) && one.status === "todo");
  const known = wanted.filter((id) => id !== null && live.some((one) => one.id === id));
  const oldOf = (id) => live.find((one) => one.id === id)?.order ?? null;
  // 账本里现在的次序：按 order 排，没有 order 的按号补在后面。
  const current = [...live].filter((one) => known.includes(one.id))
    .sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9) || a.id.localeCompare(b.id))
    .map((one) => one.id);
  const same = current.length === known.length && current.every((id, at) => id === known[at]);
  const assigned = new Map();
  const changed = new Map();
  if (same) {
    // 次序没变：每条沿用账本里那个数字，一条都不用落。
    for (const one of live) if (Number.isInteger(one.order)) assigned.set(one.id, one.order);
    return { assigned, changed, renumber: null };
  }
  // 次序变了：先保住尽可能多的号——清单顺序与号顺序之间的最长递增子序列。
  // 只比"上一条大"不够：一条号大的条目会被保下来，结果它仍排在后面，次序没修好。
  const olds = known.map((id) => oldOf(id));
  const best = new Array(known.length).fill(1);
  const from = new Array(known.length).fill(-1);
  for (let i = 0; i < olds.length; i += 1) {
    if (!Number.isInteger(olds[i])) continue;
    for (let j = 0; j < i; j += 1) {
      if (Number.isInteger(olds[j]) && olds[j] < olds[i] && best[j] + 1 > best[i]) { best[i] = best[j] + 1; from[i] = j; }
    }
  }
  let end = -1;
  for (let i = 0; i < best.length; i += 1) if (end < 0 || best[i] > best[end]) end = i;
  const keep = new Set();
  for (let i = end; i >= 0; i = from[i]) { keep.add(i); if (from[i] < 0) break; }
  let last = 0;
  const stuck = [];
  known.forEach((id, at) => {
    if (keep.has(at)) { last = olds[at]; assigned.set(id, last); return; }
    let next = null;
    for (let k = at + 1; k < known.length; k += 1) if (keep.has(k)) { next = olds[k]; break; }
    const want = between(last, next);
    if (want === null) { stuck.push(id); assigned.set(id, last + 1); last += 1; return; }
    last = want;
    assigned.set(id, want);
    changed.set(id, want);
  });
  if (stuck.length > 0) {
    // 空隙用完了：整段按 STEP 放大一次。这是唯一的"整批"代价，之后又能只挪一条。
    assigned.clear(); changed.clear();
    known.forEach((id, at) => {
      const want = (at + 1) * STEP;
      assigned.set(id, want);
      if (want !== oldOf(id)) changed.set(id, want);
    });
  }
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
