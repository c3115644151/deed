// policy/gates/judgement：判决这一格——审查通过了，这一段交回给人判过不过。
// 它一次只对一段：就是手上那一段（第一个没关的段）。
import { awaitingJudgement } from "../../facts/review.mjs";
import { openSegment } from "../segment.mjs";

export const judgementGate = (session) => {
  const shut = session ? openSegment(session) : null;
  return awaitingJudgement(session, shut)
    ? { open: true, why: "", segment: shut.id, at: shut.reviewAt ?? null }
    : { open: false, why: "没有等你判决的段" };
};
