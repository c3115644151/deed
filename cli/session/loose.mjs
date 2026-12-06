// cli/session/loose.mjs：这一屏上那句「不属于任何任务」。
//
// 盘上的改动要么在某条开着的任务名下，要么不属于任何人。不拒、不回退：
// 看见了就说出来，出路是补一条任务把它认领下来。
import { drift } from "../../lib/checkpoint.mjs";
import { lastCheckpoint } from "../../core/facts/checkpoint.mjs";
import { takingSegment } from "../../core/policy/segment.mjs";

const MAX = 8;

export const loose = (open, root) => {
  const base = lastCheckpoint(open);
  if (!base) return [];
  const raw = drift(root, base);
  if (!raw) return [];
  // 账本自己那几个文件随时在变（log、锁、快照、配置）：它们不是「谁动了项目」。
  // 清单是人的输入，算。
  const one = { ...raw, paths: raw.paths.filter((p) => p.endsWith("/execute/tasks.md") || !p.startsWith(".deed/")) };
  if (one.paths.length === 0) return [];
  // 有活在做（收活的那一段里还有没做完的条目）时，盘上的改动可能是它的，不另说一句。
  const take = takingSegment(open);
  const busy = take ? open.tasks.some((t) => t.segment === take.id && t.status === "todo") : false;
  if (busy) return [];
  const shown = one.paths.slice(0, MAX).join("、");
  const more = one.paths.length > MAX ? " 等 " + one.paths.length + " 个" : "";
  return [
    "不属于任何任务 · " + shown + more + "（+" + one.adds + " −" + one.dels + "）：没有任务开着，这些改动不挂在谁名下；" +
      "要认领就补一条任务再 deed submit，那条的起点用上一个检查点",
  ];
};
