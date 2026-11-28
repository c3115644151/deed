// policy/step: 下一步是谁、做什么——判断在这里，人话在 phrase/。
// 这一步只决定「该谁动」，一个字也不读；phrase/ 只把判断说成人话，一次判断也不做。
// 顺序即优先级：讨论域 → 开段 → 期审 → 判决 → 签收 → 交付 → 审查的四种状态。
import { currentSession } from "./session.mjs";
import { openSegment } from "./segment.mjs";
import { phrase } from "./phrase/index.mjs";
import { topicSeat } from "./step/topics.mjs";
import { openingSeat } from "./step/opening.mjs";
import { periodSeat } from "./step/period.mjs";
import { judgeSeat } from "./step/judgement.mjs";
import { signSeat } from "./step/sign.mjs";
import { deliverSeat } from "./step/deliver.mjs";
import { reviewSeat } from "./step/review.mjs";


export function nextAction(doc, config) {
  const session = currentSession(doc);
  if (!session) return phrase({ kind: "begin" });
  const segment = openSegment(session) ?? session.segments[session.segments.length - 1];
  const seat =
    topicSeat(session) ??
    openingSeat(session) ??
    periodSeat(session, segment) ??
    judgeSeat(session, segment) ??
    signSeat(doc, session, segment, config) ??
    deliverSeat(session, segment) ??
    reviewSeat(config, session, segment);
  return phrase(seat);
}
