// facts/session-open: 一行没有点名会话时落在哪一份档案。
//
// 第 55 版起档案是一个显式对象：由 session.open 开出来（全局账本），由 focus 指明现在是谁。
// 一行没点名时落在焦点上；没有焦点就停下——档案不能凭空长出来，签收过的也不是"结束了"，
// 它只是不再被聚焦：还给焦点，它就还能接着写。
//
// 旧账本（第 55 版之前）按当时的写法读：一轮就是一份档案的出生证明，那一行不写 s。
import { MEANING, meaningOf } from "../events/shape.mjs";
import { noway } from "./errors.mjs";
import { adoptOwn, focusedOf, lastSession, newSession } from "./session.mjs";

export const openPeriodFor = (doc, ev) => {
  if (meaningOf(ev) < MEANING.archives) {
    const last = lastSession(doc);
    if (ev.k === "turn") {
      if (last && !last.closedAt) {
        adoptOwn(last, ev);
        return { session: last, fresh: false };
      }
      return { session: newSession(doc, ev.at, typeof ev.own === "string" ? ev.own : null), fresh: true };
    }
    if (!last) noway("这个工作区还没有会话：先记一轮，会话自己开出来");
    if (last.closedAt) noway(`会话 ${last.id} 已经结束：先记一轮，会话自己开出来`);
    return { session: last, fresh: false };
  }
  const home = focusedOf(doc);
  if (!home) noway("这个工作区还没有聚焦的档案：deed open 开一份，或 deed session S01 指到已有的那一份");
  if (ev.k === "turn") adoptOwn(home, ev);
  return { session: home, fresh: false };
};
