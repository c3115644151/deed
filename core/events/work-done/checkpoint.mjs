// events/work-done/checkpoint: 交付那一刻拍下的两个形状——批（同一刻的几条）与检查点（两个 sha 之间的范围）。
export const batchShape = (ev) => {
  // 一批交付记的是这一批的时刻与几条：条数写进账本，撤回同批的一条之后
  // 清单仍说得出原本几条，而不是拿剩下的数现算。
  if (ev.batch === undefined) return;
  const one = ev.batch;
  if (!one || typeof one !== "object" || Array.isArray(one))
    throw new Error("task.done 的 batch 要是 {at, size}");
  if (typeof one.at !== "string" || !Number.isInteger(one.size) || one.size < 2)
    throw new Error("task.done 的 batch 要有 at 与不少于 2 的 size");
};

export const ckShape = (ev) => {
  // 检查点：交付那一刻又拍了一次，两个 sha 之间就是这条条目的范围。
  // 旧行没有这一格，读成「没有范围」——不判它异常。
  if (ev.ck === undefined) return;
  const one = ev.ck;
  if (!one || typeof one !== "object" || Array.isArray(one) || typeof one.sha !== "string" || one.sha.length < 7)
    throw new Error("task.done 的 ck 要写 {\"sha\": \"…\", \"paths\": [...]}");
  if (one.paths !== undefined && !Array.isArray(one.paths)) throw new Error("task.done 的 ck.paths 要是路径数组");
  for (const key of ["adds", "dels"])
    if (one[key] !== undefined && !Number.isInteger(one[key])) throw new Error("task.done 的 ck." + key + " 要是整数");
};
