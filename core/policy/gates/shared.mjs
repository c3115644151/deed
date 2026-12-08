// policy/gates/shared：这一层共用的两件小事——哪一期、这一期叫什么。
// 都是「从账本里数出来」的东西，不读盘、不看时钟。
import { currentSession } from "../../mechanisms/executors/session.mjs";

export const sessionOf = (doc, id) =>
  id ? doc.sessions.find((one) => one.id === id) ?? null : currentSession(doc);

export const periodOf = (doc, session) => "第 " + (doc.sessions.indexOf(session) + 1) + " 期";
