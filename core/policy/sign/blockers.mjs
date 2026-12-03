// policy/sign/blockers: 签收这一下被哪几句话挡住。每一句由它自己那一格说，这里只按顺序排。
import { openStop, segmentStop } from "./open-stop.mjs";
import { workStop } from "./work-stop.mjs";
import { topicStop } from "./topic-stop.mjs";
import { periodStop } from "./period-stop.mjs";
import { pinStop } from "./pin-stop.mjs";


export function signBlockers(doc, session, config = null) {
  if (!session) return ["现在没有在推进的会话"];
  const blockers = session.segments.length === 0 ? ["还没有交付过任何东西"] : [];
  return [
    ...blockers,
    // 签收的条件只有两条：各段都关了，每条任务都有着落（§17.3）。审查不参与——
    // 但它没读过哪一段，签收屏最前面要说出来：那是两件事。
    ...segmentStop(session),
    ...workStop(session),
    ...topicStop(session),
  ];
}
