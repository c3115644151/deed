// policy/step/deliver: 还有没交付的条目——下一步是作者把这一条交出来。
import { tasksIn } from "../task.mjs";


// 未做与延后都让这一段开着（facts/segment.mjs 的 SETTLED）：两者都得有人接走。
// 只是顺序上先催未做的那条；延后的也没有下一步的话，这一段就永远关不上。
export const deliverSeat = (session, segment) => {
  const mine = tasksIn(session, segment);
  const task = mine.find((one) => one.status === "todo") ?? mine.find((one) => one.status === "deferred");
  if (!task) return null;
  return { kind: "deliver", task };
};
