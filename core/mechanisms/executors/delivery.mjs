// mechanisms/executors/delivery: 一条交付真正动过的范围。量范围要用 git，端口由宿主给。
import { startOf } from "../../facts/checkpoint.mjs";
import { assertPorts } from "../ports.mjs";

export function deliveryRange({ task, nowSha, paths = [], ports }) {
  assertPorts(ports);
  const from = startOf(task) ?? nowSha;
  if (from === nowSha) return { paths: [], adds: 0, dels: 0 };
  return ports.git.diffStat(from, nowSha, paths);
}

// 卡上的执行器入口：deed mechanism run delivery --input '{"nowSha":"…","task":{…}}'
export function decide({ input = {} }) {
  if (!input.task || !input.nowSha) return null;
  return deliveryRange({ task: input.task, nowSha: input.nowSha, paths: input.paths ?? [], ports: input.ports });
}
