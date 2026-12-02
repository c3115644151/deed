// board/gate/sign：面板上签收那一下——一个人为一整期签下的那句话。
//
// 「签收差得欠不欠」在 core/policy/gates（它把差什么也带出来）；这里只写这一行，
// 签完把两件事摆出来：没人审过的段、带着走的未结项。
import { record } from "../../lib/record.mjs";
import { signNotes } from "../../core/policy/sign/notes.mjs";
import { gatesOf } from "../../core/policy/gates.mjs";
import { periodOf, recheck, sessionOf } from "./shared.mjs";

export const notesAfterSign = (doc, sessionId) =>
  signNotes(doc.sessions.find((one) => one.id === sessionId));

export const signGate = (root, action) => {
  const written = record(
    root,
    (doc, at) => {
      const session = sessionOf(doc, action.session ?? null);
      // 锁里再问一次：签收差的条件（议题、期审、未结项）在这段时间里可能变了。
      recheck(doc, (one) => gatesOf(one, one.config).sign, null);
      return {
        k: "sign",
        s: session.id,
        words: String(action.words ?? "").trim(),
        title: action.title ?? periodOf(doc, session),
        by: "user",
        via: "panel",
      };
    },
    { at: action.at ?? null },
  );
  return { ...written, notes: notesAfterSign(written.doc, written.ev.s) };
};
