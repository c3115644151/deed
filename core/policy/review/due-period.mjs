// policy/review/due-period: 期审该不该开始、手上有没有一份没人回答的期审清单。
import { lastPeriodBrief, needsPeriodReview, periodFresh, periodState } from "../period.mjs";
import { handOf } from "./hand.mjs";


export const duePeriod = (session) => {
  if (!needsPeriodReview(session)) return null;
  const state = periodState(session);
  if (state === "pass" || state === "stale") return null;
  const hand = handOf("period-" + session.id);
  const handed = lastPeriodBrief(session);
  if (periodFresh(session))
    return { kind: "period", segment: null, needs: "verdict", hand, brief: handed.brief, guide: handed.guide ?? null };
  return { kind: "period", segment: null, needs: "brief", hand };
};
