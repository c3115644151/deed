// policy/step/review: 段审这一段该轮到谁——清单在审查者手上，还是该出一份新的。
// 「有已发出的清单」这一问要先于签收：签收不等审查，但已经有人在读的那一份总得有人写结论。
import { countIn } from "../task.mjs";
import { freshBrief } from "../review/brief.mjs";
import { reviewState } from "../review/state.mjs";
import { pinSeat } from "./pin.mjs";
import { missingSeat } from "./missing.mjs";
import { failSeat } from "./fail.mjs";


// 清单已经交出去、还没人回答：那一位在等，下一步就是把结论落回来。
export const handedSeat = (session, segment) => {
  if (!segment) return null;
  const handed = freshBrief(session, segment);
  return handed ? { kind: "verdict-missing-fresh", segment, brief: handed.brief, total: countIn(session, segment).total } : null;
};

export const reviewSeat = (config, session, segment) => {
  const state = reviewState(config, session, segment);
  const total = countIn(session, segment).total;
  // 审查是可选工具：结论落过、或者没有可判的东西时，这里不给座位——
  // 段由活有没有着落自己关（§17.3），阻塞的活由交付那一步先接走。
  // 只在还空着的一段上给一句：范围说完就把第一条任务写进去。
  const emptySeat = segment && total === 0 ? { kind: "open-segment" } : null;
  return (
    pinSeat(config, session, segment, state) ??
    missingSeat(session, segment, state, total) ??
    failSeat(session, segment, state) ??
    emptySeat
  );
};
