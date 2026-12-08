// policy/sign/work-stop: 开着的段之外还欠着的活——那是段级视角看不见的；段里的由这一段自己说。
import { openSegment } from "../segment.mjs";


export const workStop = (session) => {
  // Work owed outside the open segment is what a segment-level view cannot see;
  // inside it, the segment's own blockers already say it.
  const open = openSegment(session);
  const loose = session.tasks.filter((one) => !open || one.segment !== open.id);
  const todo = loose.filter((one) => one.status === "todo" || one.status === "deferred");
  // 「已交付但没判」不再挡签收：审查是可选工具，一条活交了就有着落（§17.3）。
  return todo.length > 0 ? [`还有 ${todo.length} 条未完成（${todo.map((one) => one.id).join("、")}）`] : [];
};
