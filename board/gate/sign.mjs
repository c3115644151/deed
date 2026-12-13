// board/gate/sign：面板上签收那一下——一个人为一整期签下的那句话。
//
// 「签收差得欠不欠」在 core/policy/gates（它把差什么也带出来）；这里只写这一行，
// 签完把两件事摆出来：没人审过的段、带着走的未结项。
import { recordMany } from "../../lib/record.mjs";
import { enabledOf } from "../../core/mechanisms/state.mjs";
import { archiveEvent } from "../../core/mechanisms/executors/archive.mjs";
import { signNotes } from "../../core/policy/sign/notes.mjs";
import { signGate as signJudgement } from "../../core/mechanisms/executors/sign.mjs";
import { demand, periodOf, sessionOf } from "./shared.mjs";

export const notesAfterSign = (doc, sessionId) =>
  signNotes(doc.sessions.find((one) => one.id === sessionId));

// 一次签收到一期的活，攒到一堆时一个个点不现实：sessions 给一串，就整批签。
// 每一期仍然各自过一次闸——能签的写，签不了的那一条把话原样交回去，不连坐别的期。
// 批里有一条签不成时，整批不写（账本要么全落要么一字不落），把那一句交给面板。
export const signGate = (root, action) => {
  const wanted = Array.isArray(action.sessions) && action.sessions.length > 0
    ? [...new Set(action.sessions.map((one) => String(one)))]
    : [action.session ?? null];
  const written = recordMany(
    root,
    (doc) => {
      const events = [];
      // 一次只签一份时允许点名给它一个标题（账本记的就是这一句）；整批时各期用各自的期号，
      // 一个标题不可能同时属于两期。
      const named = wanted.length === 1 ? String(action.title ?? "").trim() : "";
      for (const id of wanted) {
        const session = sessionOf(doc, id);
        // 锁里再问一次：签收差的条件（议题、未结项）在这段时间里可能变了。
        // 问的是这一期自己那一格——批里签的可能不是「此刻在推进」的那一期。
        const gate = signJudgement(doc, session, doc.config);
        if (!gate.open) demand(id + "：" + gate.why);
        events.push({
          k: "sign",
          s: session.id,
          words: String(action.words ?? "").trim(),
          title: named || periodOf(doc, session),
          by: "user",
          via: "panel",
        });
      }
      if (enabledOf(doc).has("archive")) {
        const next = archiveEvent(doc);
        if (next) events.push(next);
      }
      return events;
    },
    { at: action.at ?? null },
  );
  const signed = written.evs.filter((one) => one.k === "sign").map((one) => one.s);
  return {
    ...written,
    ev: written.evs[0],
    signed,
    notes: signed.flatMap((id) => notesAfterSign(written.doc, id)),
  };
};
