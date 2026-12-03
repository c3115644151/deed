// core/facts/checkpoint.mjs：一条任务的范围落在哪两个点上。
// 只读账本，不碰盘——拍快照是 cli 层的事，这里只回答「起点与终点各是哪一个」。
//
// 起点：task.add 记下的 ck（开工那一刻工作区的样子）。
// 终点：它最后一条交付记下的 ck。没有交付过就没有终点。
export const startOf = (task) => task.checkpoints?.[0]?.sha ?? null;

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
    const sha = endOf(session.tasks[i]) ?? startOf(session.tasks[i]);
    if (sha) return sha;
  }
  return null;
};
