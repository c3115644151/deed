// policy/stage: 这一段此刻是什么样——面板卡片、状态屏、清单上那句"还没轮到"，都从这里取。
//
// 一处定义，几处只印：同一个段在卡片上叫"在判"、在状态屏叫"清单发出去、等结论"，
// 读的人以为说的是两件事。它只回答"此刻"，不回答"往里放活的那一节"（那是 takingSegment）。
import { awaitingJudgement, awaitingVerdict } from "../facts/review.mjs";
import { landingOf } from "../facts/segment.mjs";
import { verdictStands } from "./review/stands.mjs";
import { emptySegment, needsReview, reviewable } from "./review/gate.mjs";

export const STAGE = {
  closed: "已关闭",
  exempt: "免审 · 等封存",
  review: "要审 · 还没出清单",
  empty: "一条交付都没有 · 等封存",
  judging: "在判",
  waiting: "等判决",
  stale: "要重审",
  queued: "等前面",
  sealed: "免审",
  taking: "收活",
};

// 「不用审」与「要审」是审查设置给的两格：前者等 --skip 封存，后者等出清单。都是人按的那一下。
const afterReview = (session, segment, config) => {
  if (!needsReview(config, session, segment)) return "exempt";
  if (reviewable(session, segment)) return "review";
  // 要审、有活可一条交付都没有：没有可判的东西，等的是封存，不是一份清单。
  // 刚开的段（还没有条目）走这里也不是 empty——它在收活。
  return emptySegment(session, segment) ? "empty" : null;
};

// 手上有一份清单、或者结论已经交回给人判：这两句说的是「此刻在等谁」，不在这一格以外判。
const waitingOn = (session, segment) => {
  if (awaitingVerdict(session, segment)) return "judging";
  if (!awaitingJudgement(session, segment)) return null;
  return verdictStands(session, segment) ? "waiting" : "stale";
};


// 收活的那一段是「新活会落进去的那一节」，与 facts 的落点同一个判断：
// takingSegment 回答的是清单排版用的老问题，两者在"手上那批停着"时不是同一段。
const landingStage = (session, segment) => {
  const land = landingOf(session);
  return land && land.id === segment.id ? "taking" : "queued";
};

export const stageOf = (session, segment, config) => {
  if (segment.closedAt !== null) return "closed";
  const asked = waitingOn(session, segment) ?? (segment.verdict === "exempt" ? "sealed" : afterReview(session, segment, config));
  return asked ?? landingStage(session, segment);
};
