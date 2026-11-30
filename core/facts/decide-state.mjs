// facts/decide-state: 讨论的四个格——主线、已定、未定、已否。
// 纯函数：session 进，改 session；不读盘、不看时钟。
//
// 要点那一层撤掉之后，讨论的产物不是「agent 的心得」，而是这四格：
// 时间序的碎片越积越多、没法用；状态序的四格越用越短、能重载。
// 已否是最贵的一格——没有它，一个被否掉的方案过两周会原样回来。

export const setMain = (session, { text, why, at, by, round }) => {
  session.main = { text, why: why ?? null, at, by, round };
};

export const addDecided = (session, { id, text, why, counter, at, by, round }) => {
  session.decided.push({ id, text, why, counter, at, by, round, overturnedWhy: null, overturnedAt: null });
};

export const overturnDecided = (session, { id, why, at }) => {
  const one = session.decided.find((it) => it.id === id);
  one.overturnedWhy = why;
  one.overturnedAt = at;
};

export const addOpen = (session, { id, text, stuck, at, by, round }) => {
  session.opens.push({ id, text, stuck, at, by, round, resolvedBy: null, resolvedAt: null });
};

export const closeOpen = (session, { id, by, at }) => {
  const one = session.opens.find((it) => it.id === id);
  one.resolvedBy = by;
  one.resolvedAt = at;
};

export const addRejected = (session, { id, text, why, revive, at, by, round }) => {
  session.rejects.push({ id, text, why, revive, at, by, round });
};
