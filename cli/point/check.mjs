// cli/point/check.mjs：要点能不能改、挂得上挂不上——三条拒绝都在这里说清楚。
import { fail } from "../session.mjs";

export function checkPoint(session, update, existing, topic) {
  if (update && !existing) fail("账本里没有要点 " + update + "：改要点要点名已有的那一条");
  if (existing?.absorbedBy)
    fail("要点 " + update + " 已经被 " + existing.absorbedBy + " 收编：它是议题的历史来源，改要开新议题");
  if (!topic) return;
  const home = (session.topics ?? []).find((one) => one.id === topic);
  if (!home) fail("账本里没有议题 " + topic + "：要点挂不上");
  if (home.state !== "draft") fail("议题 " + topic + " 已经成立：要点挂不上，要补就开新议题");
}
