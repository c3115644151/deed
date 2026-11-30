// cli/decide/rows: 四格各自要写的账本行——一格一条，动词只负责认格子。
import { nextId } from "../session.mjs";

export const mainRow = (flags, session, text) => ({
  k: "decision", s: session.id, target: "main", text, why: flags.why, by: "agent",
});

export const decidedRow = (doc, flags, session, text) => ({
  k: "decision", s: session.id, target: "decided", id: nextId(doc, "D"), text, why: flags.why, counter: flags.counter, by: "agent",
});

export const openRow = (doc, flags, session, text) => ({
  k: "decision", s: session.id, target: "open", id: nextId(doc, "O"), text, stuck: flags.stuck, by: "agent",
});

export const rejectedRow = (doc, flags, session, text) => ({
  k: "decision", s: session.id, target: "rejected", id: nextId(doc, "R"), text, why: flags.why, revive: flags.revive, by: "agent",
});

export const overturnRow = (flags, session) => ({
  k: "decision", s: session.id, target: "overturn", id: flags.overturn, why: flags.why, by: "agent",
});

export const closeRow = (flags, session) => ({
  k: "decision", s: session.id, target: "close", id: flags.close, by: "agent",
});
