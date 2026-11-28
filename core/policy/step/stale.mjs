// policy/step/stale: 结论旧了要重审，但重审的清单可能已经在手上：那一步是落结论，不是再发一份。
import { freshBrief } from "../review/brief.mjs";


export const staleSeat = (session, segment, state) => {
  if (state !== "stale") return null;
  const fresh = freshBrief(session, segment);
  return fresh
    ? { kind: "verdict-stale-fresh", segment, brief: fresh.brief }
    : { kind: "verdict-stale-restart", segment };
};
