// mechanisms/executors/delivery: 一条交付真正动过的范围。量范围要用 git，端口由宿主给。
import { startOf } from "../../facts/checkpoint.mjs";
import { assertPorts } from "../ports.mjs";

// 「这一条动了什么」= 它的起点到最后这一棵之间的差。起点是条目被写进清单那一刻的基线
// （§17.1：那时已经在盘上、还没落到哪条名下的东西，由这条条目认领）。
// 基线里夹着别人在这次之后交过的文件，落在下面 byTask 那一处剥掉：一条路径归第一次记它的那条交付。
export function deliveryRange({ task, nowSha, paths = [], ports }) {
  assertPorts(ports);
  const from = startOf(task) ?? nowSha;
  if (from === nowSha) return { paths: [], adds: 0, dels: 0 };
  return ports.git.diffStat(from, nowSha, paths);
}

// 别人在这次基线之后交过的路径不算这一条的：基线的 diff 照样会把它算进来，
// 读的人就分不清这条到底动了什么。界是那次交付的终点**不是**我的基线——
// 等于基线的那一次，就是基线包含的那一次，它动的路径我有权再动一遍（写了一份、又删掉）。
export const byOthers = (session, id, from = null) =>
  new Set(
    session.tasks
      .filter((one) => one.id !== id)
      .flatMap((one) =>
        (one.evidence ?? [])
          .filter((proof) => !from || proof.ck?.sha !== from)
          .flatMap((proof) => proof.changed ?? []),
      ),
  );

// 卡上的执行器入口：deed mechanism run delivery --input '{"nowSha":"…","task":{…}}'
export function decide({ input = {} }) {
  if (!input.task || !input.nowSha) return null;
  return deliveryRange({ task: input.task, nowSha: input.nowSha, paths: input.paths ?? [], ports: input.ports });
}
