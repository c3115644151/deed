// policy/gates/judgement：判决这一格——审查通过了，这一段交回给人判过不过。
// 它一次只对一段：就是手上那一段（第一个没关的段）。
import { awaitingJudgement } from "../../facts/review.mjs";
import { openSegment } from "../segment.mjs";

// waiting 是「此刻所有审查通过、还没人判」的段号：面板只按其中一段，
// 但按的人若报的是别的段号，「它还没有审查通过」这句话得由这里的事实说得出来。
export const judgementGate = (session) => {
  const shut = session ? openSegment(session) : null;
  const waiting = (session?.segments ?? [])
    .filter((one) => one.closedAt === null && one.verdict === "pass")
    .map((one) => one.id);
  return awaitingJudgement(session, shut)
    ? { open: true, why: "", segment: shut.id, at: shut.reviewAt ?? null, waiting }
    : { open: false, why: "没有等你判决的段", waiting };
};
