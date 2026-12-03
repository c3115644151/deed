// policy/sign/open-stop: 手上还开着的那一段为什么还不能封。
import { settledSegment } from "../../facts/segment.mjs";
import { countIn } from "../task.mjs";


// 段还开着就是签不了——这是签收的两条之一（另一条是每条任务都有着落）。
export const segmentStop = (session) => {
  // 活都已经有着落的段（旧账本里的 closedAt 还没重算）不算「还开着」。
  const open = session.segments.filter((one) => one.closedAt === null && !settledSegment(session, one));
  if (open.length === 0) return [];
  return open.map((one) => {
    const count = countIn(session, one);
    // 延后也是没做完：它同样挂着这一段，只是这一轮不做。
    const left = count.todo + count.deferred;
    return one.id + " 还开着（还有 " + left + " 条没做完）：段里每条任务都有着落，它自己就关上";
  });
};

