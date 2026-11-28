// facts/ask-state.mjs：一个问题的结句只从这里改。
// 问一次会留下三种结局：答了、撤了、还开着——question 的 state 与结句在一起，别拆开。

export const settle = (ask, { state, decision, why, by, at }) => {
  ask.state = state;
  ask.decision = decision ?? null;
  ask.why2 = why ?? null;
  ask.by = by ?? null;
  ask.closedAt = at;
};
