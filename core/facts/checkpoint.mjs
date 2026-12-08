// core/facts/checkpoint.mjs：一条条目的范围落在哪两个点上。
// 只读账本，不碰盘——拍快照是 cli 层的事，这里只回答「起点与终点各是哪一个」。
//
// 起点：task.add 记下的 ck（开工那一刻工作区的样子）。它可以是**一棵树**：
// 第一条条目没有上一个检查点时，起点就是空树或 HEAD 那一棵（§17.1 的找补路），
// 那样盘上已经改好、还没落到哪条条目名下的东西也能被它认领。
// 终点：它最后一条交付记下的 ck。没有交付过就没有终点。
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

// 整份账本里最后落下的那个检查点：新条目从这里接上，不另起一条线。
export const lastCheckpoint = (session) => {
  for (let i = session.tasks.length - 1; i >= 0; i -= 1) {
    const sha = endOf(session.tasks[i]) ?? parentOf(session.tasks[i]);
    if (sha) return sha;
  }
  return null;
};
