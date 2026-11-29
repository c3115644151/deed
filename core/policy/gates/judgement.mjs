// policy/gates/judgement：判决这一格——审查通过了，这一段交回给人判过不过。
// 它一次只对一段：就是第一个没关的段。
import { awaitingJudgement } from "../../facts/review.mjs";
import { openSegment } from "../segment.mjs";
import { verdictStands } from "../review/stands.mjs";

// 「等你判决」有两问：审查通过了没有（awaitingJudgement），那份结论还算不算数（verdictStands）。
// 少问第二句的后果是实打实的：审查通过后跑一次 deed submit 改标题，touchedAt 越过 review.at，
// 屏上同时写着「要重审」和「判决通过」，按下去就在没人审过的内容上关掉这一段、把交付全判成
// accepted。step/judgement 与 sign/open-stop 两处一直在问两句，闸表这一处漏了。
export const judgeReady = (session, segment) =>
  Boolean(segment) && awaitingJudgement(session, segment) && verdictStands(session, segment);

// waiting 是「此刻所有能判」的段号：面板只按其中一段，但按的人若报的是别的段号，
// 「它还没有审查通过」或「它的结论已经过期」这两句话得由这里的事实说得出来。
export const judgementGate = (session) => {
  const shut = session ? openSegment(session) : null;
  const waiting = (session?.segments ?? []).filter((one) => one.closedAt === null && judgeReady(session, one)).map((one) => one.id);
  if (judgeReady(session, shut)) return { open: true, why: "", segment: shut.id, at: shut.reviewAt ?? null, waiting };
  const why =
    shut && shut.verdict === "pass" && !verdictStands(session, shut)
      ? shut.id + " 的结论已经过期（这一段又动过）：要重审，判的是新内容。deed review --segment " + shut.id + " 另出一份清单"
      : "没有等你判决的段";
  return { open: false, why, waiting };
};
