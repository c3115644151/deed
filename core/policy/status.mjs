// policy/status: 一份档案现在是什么状态、在哪个阶段。两问都不读盘，只看重放出来的事实。
//
// 状态（生命周期）：活跃 / 待签收 / 归档——归档不是丢掉，写进新活它自己变回活跃。
// 阶段（在干什么）：讨论 / 执行 / 验收 / 归档——目录只是文档的住处，判的是事实。
import { openSegment } from "./segment.mjs";

export const statusOf = (session) => {
  if (!session) return "idle";
  if (openSegment(session)) return "active";
  if (session.closedAt) return "archived";
  if (session.tasks.length === 0) return "active";
  return "awaiting";
};

export const phaseOf = (session) => {
  if (!session) return "idle";
  if (openSegment(session)) return "execute";
  if (session.closedAt) return "archived";
  if (session.tasks.length === 0) return "discuss";
  return "accept";
};
