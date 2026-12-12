// policy/claim：领一条活之前，段有没有轮到它。任务包也必须守同一条边界。
// 段是执行与审查的单位：队列头上的段接收交付，排在后面的段只记条目。
import { takingSegment } from "./segment.mjs";
import { queuedRefusal } from "./gate/queued.mjs";

export const segmentRefusal = (session, task) => {
  const take = takingSegment(session);
  if (!take) return "现在没有接收交付的段：先 deed plan/submit 把这一段开出来";
  const home = session.segments.find((one) => one.id === task.segment) ?? null;
  const queued = queuedRefusal(task, home, session);
  if (queued) return queued;
  if (task.segment !== take.id)
    return "条目 " + task.id + " 在段 " + task.segment + "，当前接收交付的是 " + take.id + "：任务包不能跨段";
  return null;
};
