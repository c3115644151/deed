// cli/verbs/mechanism/graph.mjs：机制图谱——按层排开、依赖、装配顺序与问题；--json 给机器读。
import { graphOf, TIER_ORDER } from "../../../core/mechanisms/graph.mjs";

const print = (graph, enabled) => {
  console.log("");
  console.log("机制图谱 · " + graph.nodes.length + " 条 · 启用 " + enabled.size);
  for (const tier of TIER_ORDER) {
    const rows = graph.nodes.filter((one) => one.tier === tier);
    if (rows.length === 0) continue;
    console.log("  " + tier);
    for (const one of rows)
      console.log("    " + (one.on ? "✓" : "—") + " " + one.id + (one.requires.length ? " ← " + one.requires.join("、") : "") + (one.executor ? "" : one.entry ? " · 入口 " + one.entry : " · 未接执行器"));
  }
  for (const one of graph.missing) console.log("  ✗ 依赖不存在：" + one.to + " ← " + one.from);
  for (const one of graph.problems) console.log("  ✗ " + one.detail);
  console.log("  装配 · " + (graph.problems.length === 0 ? "通过" : "未通过") + " · " + graph.order.join(" → "));
};

export default function graph({ flags, enabled }) {
  const graph = graphOf({ enabled });
  if (flags.json) console.log(JSON.stringify(graph, null, 2));
  else print(graph, enabled);
  if (graph.missing.length > 0 || graph.problems.length > 0) process.exitCode = 1;
}
