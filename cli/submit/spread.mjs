// cli/submit/spread.mjs
// 次序变了之后怎么发号：保住尽可能多的旧号，只给真换了位置的那几条取中点；
// 空隙用完就整段按 STEP 放大一次（一次性代价，之后又能只挪一条）。
//
// 为什么不是"上一条比它小就保"：号大的条目会被保下来，结果它仍排在后面，
// 次序根本没修好。保的集合必须是递增的——清单顺序与号顺序的最长递增子序列。
//
// 纯的：不需要账本，只要"每条的旧号"。

import { STEP, between } from "./orders.mjs";

export const spread = (known, oldOf) => {
  const assigned = new Map();
  const changed = new Map();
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
  let stuck = false;
  known.forEach((id, at) => {
    if (keep.has(at)) { last = olds[at]; assigned.set(id, last); return; }
    let next = null;
    for (let k = at + 1; k < known.length; k += 1) if (keep.has(k)) { next = olds[k]; break; }
    const want = between(last, next);
    if (want === null) { stuck = true; assigned.set(id, last + 1); last += 1; return; }
    last = want;
    assigned.set(id, want);
    changed.set(id, want);
  });
  if (!stuck) return { assigned, changed };
  // 空隙用完了：整段按 STEP 放大一次。
  const wide = new Map();
  const fresh = new Map();
  known.forEach((id, at) => {
    const want = (at + 1) * STEP;
    wide.set(id, want);
    if (want !== oldOf(id)) fresh.set(id, want);
  });
  return { assigned: wide, changed: fresh };
};
