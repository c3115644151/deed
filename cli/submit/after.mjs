// cli/submit/after.mjs：记完账之后要说与要核的那几件事。一条事件都没落成之前不说话。
//
// 三件事，顺序固定：真交付过才推进工作区基线；复用过的跑说清复用的是哪一次；
// 记账之后再核一遍「那句话指得到东西吗」——它点到的路径此刻在不在、是不是空壳。
// 最后一件只报不改：它已经在账本里了，能做的就是把对不上的交回去。
import { checkLanded } from "../../lib/landed.mjs";
import { writeSnapshot } from "../../lib/store.mjs";

export function afterStamped({ root, stamped, scanned, earlierRun }) {
  // 只有真交付过才刷新基线：一次只加条目或只领号的 submit 如果也刷新，
  // 工作区里那些改动就被它吃掉了——下一条交付看起来什么都没动。
  if (stamped.some((ev) => ev.k === "task.done")) writeSnapshot(root, scanned.now);
  // 记账之后只留一句：这一步真的跑过。没有这一行，谁也不知道它跑没跑。
  if (earlierRun) console.log("复用上一次的跑 · " + earlierRun.command + " · 工作区自 " + earlierRun.at + " 起没变");
  const landed = stamped.filter((ev) => ev.k === "task.done");
  const checked = landed.filter((ev) => (ev.files ?? []).length > 0);
  const broken = checkLanded(root, landed);
  if (checked.length > 0)
    console.log(
      broken.length > 0
        ? "记账后核对 · " + broken.length + " 条对不上"
        : "记账后核对 · " + checked.length + " 条都对得上当时那份内容",
    );
  return broken;
}
