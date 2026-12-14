// cli/verbs/roadmap/view.mjs：这条计划此刻长什么样——只读，一行一个计划段。
// 「下一步」只有一处（deed state）：这条计划视图只说计划层面还能做什么，不跟 state 抢那一句。
import { phasesOf } from "../../../core/facts/roadmap.mjs";
import { roadmapJson } from "./json.mjs";
import advice from "./advice.mjs";
import line from "./line.mjs";

export function printRoadmap(doc) {
  const roadmap = doc.roadmap;
  if (!roadmap) {
    console.log("整体计划 · 未声明");
    console.log('  deed roadmap --goal "这个项目要做成什么"');
    return;
  }
  console.log("整体计划 · " + (roadmap.goal?.text ?? "（目标未写）"));
  const phases = phasesOf(roadmap);
  if (phases.length === 0) {
    console.log('  计划段 · 还没有：deed phase add P1 --title "…"');
    return;
  }
  for (const phase of phases) console.log(line(phase, roadmap.active));
  console.log(advice(roadmap, phases));
}

// 机器那一侧：同一次判断，一份 JSON（没有计划时给 null，不是空壳）。
export default function view(doc, flags) {
  if (flags.json) console.log(JSON.stringify(roadmapJson(doc), null, 2));
  else printRoadmap(doc);
}
