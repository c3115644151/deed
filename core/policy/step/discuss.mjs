// policy/step/discuss: 开段之前先有目标句。讨论可以很短，但不能跳过。
export const discussSeat = (session) =>
  session.segments.length > 0 || session.tasks.length > 0 || String(session.goal?.text ?? "").trim()
    ? null
    : { kind: "need-goal", session };
