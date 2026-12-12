// facts/claim: 条目在同一份档案里被哪个 worker 领走，允许动哪些路径。
// 纯函数：session/task 进，值出；不读盘、不看时钟。
//
// 领一条活不是"把会话切一份"：会话只有一份，执行者可以有多个。claim 记的是
// 「这条活此刻归谁、允许碰哪里」，不是又开一份档案。

const clean = (value) =>
  String(value ?? "")
    .trim()
    .replace(/\\/gu, "/")
    .replace(/^\.\/+/u, "")
    .replace(/\/+$/u, "");

// 路径范围用相对工作区的正斜杠写法。空串与 "." 都表示整个工作区（只该在显式
// 领一条跨目录的活时出现）；带 .. 的路径在命令入口就被拒。
export const normalizeScope = (value) => clean(value) || ".";

export const scopes = (value) => {
  const list = Array.isArray(value) ? value : String(value ?? "").split(",");
  return list.map((one) => normalizeScope(one)).filter((one) => one !== "");
};

export const underScope = (path, scope) => {
  const one = normalizeScope(path);
  const home = normalizeScope(scope);
  return home === "." || one === home || one.startsWith(home + "/");
};

export const overlap = (a, b) => {
  const one = normalizeScope(a);
  const two = normalizeScope(b);
  return one === "." || two === "." || one === two || one.startsWith(two + "/") || two.startsWith(one + "/");
};

// 这一次 claim 与同档案里另一条活已经领走的范围有没有交叠。
// 只挡住"同时"：释放之后同一条路径可以再领，交付完成之后也自然消失。
export function claimConflict(session, id, paths) {
  for (const task of session.tasks) {
    if (task.id === id || task.status !== "todo") continue;
    const held = task.claim;
    if (!held) continue;
    for (const one of paths)
      for (const two of held.paths)
        if (overlap(one, two))
          return (
            task.id + " 已经由 " + held.worker + " 领走，范围与 " + one + " 交叠（" + two + "）：" +
            "先让它交付或释放，再领这一条"
          );
  }
  return null;
}

export const outOfScope = (task, changed) => {
  if (!task.claim) return null;
  for (const one of changed ?? [])
    if (!task.claim.paths.some((scope) => underScope(one, scope))) return one;
  return null;
};
