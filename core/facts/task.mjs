// facts/task: 条目（task）的事实——它在哪一段、动过没有、上一次判定是什么。
// 纯函数：session/task 进，值出。

import { mustFind } from "./lookup.mjs";

export const taskOf = (session, id) => mustFind(session.tasks, id, "任务");

export const rederive = (task) => {
  const paths = [];
  const sizes = {};
  for (const proof of task.evidence) {
    // 交付自己记下的文件也算碰过：老账本里的单文件交付没有工作区差可量（changed 为空），
    // 只认 changed 就会让审查设置看不见它到底动了哪一份字节。
    const touched = [...(proof.changed ?? []), ...(proof.files ?? []).map((one) => one.path)];
    for (const one of touched) if (!paths.includes(one)) paths.push(one);
    Object.assign(sizes, proof.sizes ?? {});
  }
  task.changed = paths;
  task.sizes = sizes;
  return task;
};

export const lastResultOf = (session, id) => {
  const hits = session.reviews
    // 被后一份结论取代的（voidedBy 换代）：它的逐条判定仍然是对当时那份字节下的，
    // 只要那一条自己没再动过，就该沿用。被推翻的（review.overturn）不一样——那是一句
    // "判错了"，它的判定不能再用，所以 overturned 的仍然排除。
    .filter((one) => one.scope !== "session" && !one.overturned)
    .flatMap((one) =>
      (one.results ?? [])
        .filter((two) => two.id === id)
        // 作废时刻跟着那一条走：屏上要说「那条结论作废了」，读的人得知道它指的是哪份结论。
        .map((two) => ({ ...two, at: one.at, by: one.by, voidedAt: one.voidedAt ?? null })),
    );
  return hits.at(-1) ?? null;
};

// 一条交付记了哪些字节：新的形状是 files（一批文件），早的是 digest+path（一个文件）。
// 印卡片与记撤回都要同一份答案，所以只在这里写一次。
export const proofsOf = (one) =>
  one?.files ?? (one?.digest && one?.path ? [{ path: one.path, digest: one.digest }] : []);
