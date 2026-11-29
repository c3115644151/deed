// policy/gates/period：期审这一格——各段都关了、没有未做与未判，才谈这一期做成的样子。
import { needsPeriodReview, lastPeriodBrief, periodState } from "../period.mjs";
import { periodOf } from "./shared.mjs";
import { unsettledSheet } from "../../facts/review.mjs";

export const periodGate = (doc, session) => {
  if (!session) return { open: false, why: "还没有在推进的一期" };
  if (session.closeKind) return { open: false, why: "这一期已经结束" };
  if (!needsPeriodReview(session)) return { open: false, why: "这一期还不到期审的时候：段都关了、没有未做与未判之后才有这一层" };
  // 期审已经过去、之后也没再动过：这一格没有可判的东西。due 与下一步早就说"没有期审"，
  // 只有这一格不说，按下去就是一份没人会被叫来判的卷子。
  const state = periodState(session);
  if (state === "pass") return { open: false, why: "这一期的期审已经判过了" };
  if (state === "stale") return { open: false, why: "这一期的期审结论过期了：之后又有段动过，等下一步重新出清单" };
  const handed = lastPeriodBrief(session);
  if (handed && unsettledSheet(handed))
    return { open: false, why: "期审清单交出去了，正在判", reuse: handed.brief ?? "" };
  return { open: true, why: "", title: periodOf(doc, session) };
};
