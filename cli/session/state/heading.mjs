// cli/session/state/heading.mjs：这一屏的抬头——哪一份 deed、项目声明、钩子、没有档案时的状态。
import { projectState } from "../../../core/mechanisms/executors/checks.mjs";
import { reading } from "../../../core/mechanisms/executors/session.mjs";
import { treeOf } from "../../../lib/tree.mjs";
import { hookConnected } from "../../../lib/heartbeat.mjs";
import { runLine } from "../../../lib/version.mjs";
import { ROOT } from "../base.mjs";

// 没接过 deed 的目录不能看起来"一切正常"：状态里每个字都得有账本撑着。
// 返回 false 表示这一屏到此为止（没有设置基线，读不出任何状态）。
export function heading(doc, events, open, { full }) {
  const config = doc.config;
  if (!config) {
    console.log("");
    console.log("这个目录还没有接入 deed。先运行 deed init：它会把设置基线记进账本");
    console.log("  账本 " + (events.length ? events.length + " 条，但没有设置基线，读不出状态" : "还没有"));
    console.log("");
    return false;
  }
  console.log("");
  // 敲的是哪一份 deed：自跑时改完代码、敲的却还是 PATH 上装的那份复制件，是最容易白忙一场的一种——
  // 版本号一样，行为不一样。没有档案时也要说，所以放在第一行，不进「有档案」那个分支。
  console.log(runLine({ root: ROOT }));
  // 这一屏只放「此刻要动的那一步」与它旁边的实体。体检那一行属于维护面，声明成项目、
  // 或者有红项时才印：一个工作区模式的新目录，第一行不该是"你还没声明成项目"。
  const standing = projectState(doc, treeOf(ROOT), { ok: true }, { scope: "project" });
  if (standing.declared)
    console.log(
      "项目 · " + standing.shape + " · " +
        (standing.missing.length ? standing.missing.length + " 项待处置" : "健康") +
        (standing.missing.length ? "（" + standing.missing.join("、") + "）" : ""),
    );
  // 宿主钩子接没接是硬事实，但它不是 agent 的动作：留给 deed check 与 --full。
  if (full && !hookConnected(ROOT)) console.log("原文 · 不进账本（宿主钩子未接，对话不会被记录）");
  // 没有档案时这一行是唯一的「状态」；有档案时它由下面那一行说，不再重复。
  if (!open) console.log("状态 · " + ({ idle: "没有在推进的会话", discuss: "讨论", execute: "执行", accept: "验收", archived: "归档（仍聚焦；继续写入会回到活跃）" }[reading(doc, open)]));
  return true;
}