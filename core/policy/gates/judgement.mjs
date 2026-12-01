// policy/gates/judgement：判决这一格——审查通过了，这一段交回给人判过不过。
// 它一次只对一段：就是第一个没关的段。
//
// 三问：审查通过了没有、那份结论还算不算数、以及段里有没有「判过之后才加进来」的条目。
// 最后一问是 D11 的后果：通过之后这一段照收新活（谁也不冻了），那些活还没被判过，
// 判决就不能落——否则判的是旧的那份清单，新活借着同一次判决一起过去了。
import { tasksIn } from "../task.mjs";
import { awaitingJudgement } from "../../facts/review.mjs";
import { openSegment } from "../segment.mjs";
import { verdictStands } from "../review/stands.mjs";
import { reviewOf } from "../review/verdict.mjs";
import { settledSince } from "../review/settled-result.mjs";

// 段里交了、却还没被任何一份结论判过的条目：它们在等下一份清单。
export const unjudgedIn = (session, segment) => {
  const review = reviewOf(session, segment);
  if (!review) return [];
  return tasksIn(session, segment)
    .filter((one) => one.status === "done" || one.status === "accepted")
    .filter((one) => !(review.results ?? []).some((each) => each.id === one.id) && !settledSince(session, one))
    .map((one) => one.id);
};

export const judgeReady = (session, segment) =>
  Boolean(segment) &&
  awaitingJudgement(session, segment) &&
  verdictStands(session, segment) &&
  unjudgedIn(session, segment).length === 0;

export const judgementGate = (session) => {
  const shut = session ? openSegment(session) : null;
  const waiting = (session?.segments ?? []).filter((one) => one.closedAt === null && judgeReady(session, one)).map((one) => one.id);
  if (judgeReady(session, shut)) return { open: true, why: "", segment: shut.id, at: shut.reviewAt ?? null, waiting };
  const behind = shut ? unjudgedIn(session, shut) : [];
  const why =
    behind.length > 0
      ? shut.id + " 里还有没判过的条目（" + behind.join("、") + "）：deed review --segment " + shut.id + " 另出一份清单，判过之后才轮到你判"
      : shut && shut.verdict === "pass" && !verdictStands(session, shut)
        ? shut.id + " 的审查通过还没有落在账上：deed review --segment " + shut.id + " 先落一份结论"
        : "没有等你判决的段";
  return { open: false, why, waiting };
};
