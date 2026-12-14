// roadmap: 整体计划——项目目标与计划段。期只在这条计划里工作；计划段是容器。
//
// 一个动作一个模块（cli/verbs/roadmap/*.mjs）：这个文件只做分派——读（view 印给人看、json 给脚本）
// 与写（set 换目标句）。printRoadmap / roadmapJson 从这里转出去：deed phase 要用同一个视图，
// 计划段那张表在盘上只有一份。
import { parse, load } from "../session.mjs";
import view from "./roadmap/view.mjs";
import setGoal from "./roadmap/set.mjs";

export { printRoadmap } from "./roadmap/view.mjs";
export { roadmapJson } from "./roadmap/json.mjs";

export default function roadmap(argv) {
  const { flags } = parse(argv, "roadmap");
  const { doc } = load();
  if (flags.goal !== undefined) return setGoal({ flags, doc });
  view(doc, flags);
}
