// policy/stage: 这一段此刻是什么样——面板卡片、状态屏、清单上那句"还没轮到"，都从这里取。
//
// 一处定义，几处只印：同一个段在卡片上叫"在判"、在状态屏叫"清单发出去、等结论"，
// 读的人以为说的是两件事。它只回答"此刻"，不回答"往里放活的那一节"（那是 takingSegment）。
import { awaitingVerdict } from "../facts/review.mjs";
import { landingOf } from "../facts/segment.mjs";
import { tasksIn } from "./task.mjs";

const hasTodo = (session, segment) => tasksIn(session, segment).some((one) => one.status === "todo");
import { wanted } from "./review/wanted.mjs";

export const STAGE = {
  closed: "已关闭",
  judging: "在判",
  queued: "等前面",
  // 「要不要审」不再是这一格的问题：审查是可选的，段只被它自己的活挡住。
  judgeable: "有结论可判",
  taking: "接收交付",
};

// 手上有一份清单：这一句说的是「此刻在等谁」，不在这一格以外判。
// 结论落下之后段不再等谁——它由活有没有着落自己关（§17.3）。
const waitingOn = (session, segment) =>
  awaitingVerdict(session, segment) ? "judging" : null;


// 接收交付的那一段是「新活会落进去的那一节」，与 facts 的落点同一个判断：
// takingSegment 回答的是清单排版用的老问题，两者在"手上那批停着"时不是同一段。
const landingStage = (session, segment) => {
  const land = landingOf(session);
  return land && land.id === segment.id ? "taking" : "queued";
};

export const stageOf = (session, segment, config) => {
  if (segment.closedAt !== null) return "closed";
  const asked = waitingOn(session, segment);
  if (asked) return asked;
  // 还有没交的活：这一段在接收交付——新活就落在这里，比"有结论可判"更该先说。
  // 手上没事可做了，才把"审查是可选的"那一句说出来。
  const land = landingStage(session, segment);
  if (hasTodo(session, segment)) return land;
  return wanted(session, segment, config) ?? land;
};
