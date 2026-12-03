// facts/session-of: 一行落在哪一期——点名的那期还活着没有；没有点名时交给 session-open。
// 纯函数：doc/ev 进，session 出；它只把 ev.s 写成落点，不建会话、不改别的事实。
import { noway } from "./errors.mjs";
import { openPeriodFor } from "./session-open.mjs";

// The ledger records where each event landed, so a later reader can address
// a period by id. The turn that opens a period is the exception: it is the
// period's birth, and pointing at a session that does not exist yet would
// make the line unreadable on its own.
const bind = (ev, session) => {
  ev.s = session.id;
  return session;
};

// 关闭的那一期：签收、强制签收、归档各说各的。
const closeName = (one) => (one.closeKind === "signed" ? (one.sign?.forced ? "强制签收" : "签收") : "归档");

const byId = (doc, ev) => {
  const found = doc.sessions.find((one) => one.id === ev.s);
  if (!found) noway(`账本里没有这个会话：${ev.s}`);
  if (found.closedAt) noway(`会话 ${found.id} 已经结束（${closeName(found)}），不能再往里写`);
  return found;
};

export function sessionOf(doc, ev) {
  if (ev.s === undefined || ev.s === null) {
    const { session, fresh } = openPeriodFor(doc, ev);
    return fresh ? session : bind(ev, session);
  }
  return bind(ev, byId(doc, ev));
}
