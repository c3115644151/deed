// cli/submit/checkpoint.mjs：这一批记账之前，给工作区拍一次快照。
//
// 拍一次就够：同一批里的新条目从这里接上起点，勾上的那条从这里落下终点——
// 它们看的是同一刻的工作区，分开拍反而会造出两个本来不存在的时刻。
import { snapshot, diffStat } from "../../lib/checkpoint.mjs";
import { lastCheckpoint } from "../../core/facts/checkpoint.mjs";
import { startOf } from "../../core/facts/checkpoint.mjs";
import { refuse } from "./refusal.mjs";

export const snap = (root, one, message, project = null) => {
  // 项目区就是 diff 的计算范围（§17.2）：没声明过区时留空，snapshot 收全部。
  const areas = (project?.areas ?? []).map((area) => area.dir);
  try {
    return snapshot(root, { parent: lastCheckpoint(one), message, paths: areas });
  } catch (error) {
    // 拍不出来只有一个原因：这个工作区不是 git 仓库（或者 git 坏了）。
    // 那不是降级使用，是执行层用不了——当场说清，不落半条账。
    return refuse(
      "这个工作区还不能拍检查点：" + (error.message || error) +
        "；先有一个 git 仓库（deed init 会替你建），没有检查点就没有改动范围",
    );
  }
};

// 一条条目真正动过的范围：它的起点到现在这一棵之间。起点缺失时（旧账本里的行）
// 就只有「上一棵到现在」，读到的人自己知道这条不是完整的一段。
export const rangeOf = (root, task, nowSha) => {
  const from = startOf(task) ?? nowSha;
  if (from === nowSha) return { paths: [], adds: 0, dels: 0 };
  return diffStat(root, from, nowSha);
};
