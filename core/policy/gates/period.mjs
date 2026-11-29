// policy/gates/period：期审这一格——各段都关了、没有未做与未判，才谈这一期做成的样子。
import { needsPeriodReview, lastPeriodBrief } from "../period.mjs";
import { periodOf } from "./shared.mjs";
import { unsettledSheet } from "../../facts/review.mjs";

export const periodGate = (doc, session) => {
  if (!session) return { open: false, why: "还没有在推进的一期" };
  if (session.closeKind) return { open: false, why: "这一期已经结束" };
  if (!needsPeriodReview(session)) return { open: false, why: "这一期还不到期审的时候：段都关了、没有未做与未判之后才有这一层" };
  const handed = lastPeriodBrief(session);
  if (handed && unsettledSheet(handed))
    return { open: false, why: "期审清单交出去了，正在判", reuse: handed.brief ?? "" };
  return { open: true, why: "", title: periodOf(doc, session) };
};
