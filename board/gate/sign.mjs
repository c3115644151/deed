// board/gate/sign：面板上签收那一下——一个人为一整期签下的那句话。
//
// 条件只有一条：签收差是一条都不欠。签完要把两件事摆出来：没人审过的段、带着走的未结项。
import { record } from "../../lib/record.mjs";
import { signBlockers } from "../../core/policy/sign/blockers.mjs";
import { exemptSegments } from "../../core/policy/sign/exempt.mjs";
import { debt } from "../../core/policy/sign/debt.mjs";
import { demand, periodOf, sessionOf } from "./shared.mjs";

export const notesAfterSign = (doc, sessionId) => {
const session = doc.sessions.find((one) => one.id === sessionId);
const notes = [];
const unread = exemptSegments(session);
if (unread.length > 0)
  notes.push("没经过审查 · " + unread.map((one) => (one.sealedWhy ? one.id + "（" + one.sealedWhy + "）" : one.id)).join("、"));
const owed = debt(session);
const list = (tasks) => tasks.map((one) => one.id).join("、");
if (owed.deferred.length + owed.dropped.length > 0)
  notes.push("带着走的未结项 · 延后 " + (list(owed.deferred) || "（没有）") + " · 放弃 " + (list(owed.dropped) || "（没有）"));
return notes;
};

export const signGate = (root, action) => {
  if (!String(action.words ?? "").trim()) demand("签收要写一句原话：这就是你为这一期签下的那句话");
  const written = record(
    root,
    (doc, at) => {
      const session = sessionOf(doc, action.session ?? null);
      if (action.session && !session) demand("账本里没有会话 " + action.session);
      if (!session) demand("还没有在推进的一期");
      if (session.closeKind) demand("这一期已经" + (session.closeKind === "signed" ? "签收" : "搁下"));
      const blockers = signBlockers(doc, session, doc.config);
      if (blockers.length > 0) demand("还不能签收：" + blockers.join("；"));
      return {
        k: "sign",
        s: session.id,
        words: String(action.words).trim(),
        title: action.title ?? periodOf(doc, session),
        by: "user",
        via: "panel",
      };
    },
    { at: action.at ?? null },
  );
  return { ...written, notes: notesAfterSign(written.doc, written.ev.s) };
};
