// facts/session-open: 一行没有点名会话时，落在最后那一期，还是它自己开一期。
// 只有一轮（turn）能开一期：任务不能凭空造一个会话，关掉的一期也不能悄悄回来。
// 纯函数：doc/ev 进，session 出；不读盘、不看时钟。
import { noway } from "./errors.mjs";
import { adoptOwn, lastSession, newSession } from "./session.mjs";

// 交回来的 fresh 说的是「这一期就是这一行开出来的」：那一行不写 s——
// 一行不能指向一个它自己刚刚造出来、读它的人还看不见的会话。
export const openPeriodFor = (doc, ev) => {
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
};
