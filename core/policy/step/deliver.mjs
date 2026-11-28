// policy/step/deliver: 还有没交付的条目——下一步是作者把这一条交出来。
import { tasksIn } from "../task.mjs";


export const deliverSeat = (session, segment) => {
  const task = tasksIn(session, segment).find((one) => one.status === "todo");
  if (!task) return null;
  return { kind: "deliver", task };
};
