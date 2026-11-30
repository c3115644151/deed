// step/brief: 讨论阶段该落一格了。
//
// 议题撤掉之后，讨论里剩下一个只属于 agent 的动作：把这一轮定下来的东西说成四格里的一格。
// 它不等人、不挡任何事——人只在两种时候出面：有题要定（可以口头说），或者签收。
// 所以这里给的是 agent 的座位，而且只在还没开始执行时给。
import { userTurns } from "../../facts/turns.mjs";

export const briefSeat = (session) => {
  if (!session) return null;
  if (session.segments.length > 0) return null;
  // 一轮都没说过话：先听人说，不给座位（一张空四格表不知道该填什么）。
  if (userTurns(session).length === 0) return null;
  if (session.main) return null;
  return { kind: "brief" };
};
