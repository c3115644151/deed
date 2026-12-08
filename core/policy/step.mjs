// policy/step: 下一步是谁、做什么——判断在这里，人话在 phrase/。
// 这一步只决定「该谁动」，一个字也不读；phrase/ 只把判断说成人话，一次判断也不做。
// 顺序即优先级：讨论域 → 开段 → 签收 → 交付 → 等结论。
// 审查不插队：手上有一份清单在等结论时，它不占「下一步」——执行的人可以接着干别的，结论回来再处理。
import { currentSession } from "../mechanisms/executors/session.mjs";
import { openSegment } from "./segment.mjs";
import { phrase } from "./phrase/index.mjs";
import { discussSeat } from "./step/discuss.mjs";
import { openingSeat } from "./step/opening.mjs";
import { signSeat } from "./step/sign.mjs";
import { deliverSeat } from "./step/deliver.mjs";
import { handedSeat, reviewSeat } from "./step/review.mjs";


export function nextAction(doc, config) {
  const session = currentSession(doc);
  if (!session) return phrase({ kind: "begin" });
  // 已经签收或搁下的一期，账本不再收新的工作：下一步只能是决定下一期做什么。
  if (session.closeKind) return phrase({ kind: "period-closed", session });
  const segment = openSegment(session) ?? session.segments[session.segments.length - 1];
  const seat =
    discussSeat(session) ??
    openingSeat(session) ??
    signSeat(doc, session, segment, config) ??
    deliverSeat(session, segment) ??
    handedSeat(session, segment) ??
    reviewSeat(config, session, segment);
  return phrase(seat);
}
