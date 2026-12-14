// core/facts/checkpoint.mjs：一条条目的范围落在哪两个点上。
// 只读账本，不碰盘——拍快照是 cli 层的事，这里只回答「起点与终点各是哪一个」。
//
// 起点：task.add 记下的 ck（开工那一刻工作区的样子）。它可以是**一棵树**：
// 第一条条目没有上一个检查点时，起点就是空树或 HEAD 那一棵（§17.1 的找补路），
// 那样盘上已经改好、还没落到哪条条目名下的东西也能被它认领。
// 终点：它最后一条交付记下的 ck。没有交付过就没有终点。
// 空树：仓库里一条提交都还没有时，第一条条目的起点就是它——「从无到有」也是它认领的东西。
// 两条入口都得用同一个值：一边用空树、一边用自己的快照，同一次交付就会算出两种范围。
export const EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";

// 新条目的起点：上一个检查点 → 这一次快照的父 → 空树（与 submit 同一条链）。
export const startFor = (last, parent) => last ?? parent ?? EMPTY_TREE;

export const startOf = (task) => {
  const one = task.checkpoints?.[0];
  return one ? (one.from ?? one.sha ?? null) : null;
};

// 拍检查点时用的父：只认提交。树可以当 diff 的一端，不能当 commit-tree 的父——
// 把树写进父位，下一条检查点会以 "is not a valid commit object" 当场停住。
export const parentOf = (task) => task.checkpoints?.[0]?.sha ?? null;

export const endOf = (task) => {
  for (let i = (task.evidence ?? []).length - 1; i >= 0; i -= 1) {
    const sha = task.evidence[i]?.ck?.sha;
    if (sha) return sha;
  }
  return null;
};

// 整份账本里最后落下的那个检查点：新条目从这里接上，一条交付也从这里量起。
// 「最后」按交付的时刻算，不按条目在清单里的位置算：T2 还开着、T1 已经交过时，
// 最后落下的检查点是 T1 那一个；按位置取会退回 T2 的起点，把 T1 交过的文件
// 又算进 T2 的范围（领取范围对不上，交付当场被拦）。
export const lastCheckpoint = (session) => {
  let best = null;
  for (const task of session.tasks)
    for (const one of task.evidence ?? []) {
      if (!one?.ck?.sha) continue;
      if (!best || String(one.at ?? "") >= String(best.at ?? "")) best = one;
    }
  if (best) return best.ck.sha;
  for (let i = session.tasks.length - 1; i >= 0; i -= 1) {
    const sha = parentOf(session.tasks[i]);
    if (sha) return sha;
  }
  return null;
};
