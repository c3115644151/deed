// govern: 治理入口。体检负责发现问题；这里给问题一个可执行的出口，
// 但不替 agent 改代码——真正的改动仍走开期、计划、交付、签收。
import { checkProject } from "../../core/mechanisms/executors/checks.mjs";
import { governById, governFor } from "../../core/checks/catalog.mjs";
import { nextPhase } from "../../core/facts/roadmap.mjs";
import open from "./open.mjs";
import plan from "./plan.mjs";
import { treeOf } from "../../lib/tree.mjs";
import { ROOT, guard, load, parse, fail } from "../session.mjs";

const printOne = (entry, rows, doc) => {
  const failed = rows.filter((one) => entry.checks.includes(one.id) && one.verdict === "fail");
  console.log("治理 · " + entry.id + " · " + entry.title);
  console.log("  目标 · " + entry.goal);
  if (failed.length > 0)
    console.log("  依据 · " + failed.map((one) => one.title).join("；"));
  else console.log("  依据 · 当前没有红项，可作为计划动作主动执行");
  console.log("  步骤");
  for (const step of entry.steps) console.log("    - " + step);
  const phase = doc?.roadmap ? doc.roadmap.active ?? nextPhase(doc.roadmap)?.id ?? null : null;
  const start = doc?.roadmap && !phase
    ? 'deed phase add P1 --title "…"，再 deed open --goal "' + entry.goal + '"'
    : "deed open " + (phase ? "--phase " + phase + " " : "") + '--goal "' + entry.goal + '"';
  console.log("  开始 · " + start);
};

export default function govern(argv) {
  const { flags, words } = parse(argv, "govern");
  guard(() => {
    const { doc } = load();
    const rows = checkProject(doc, treeOf(ROOT));
    const id = words[0] ?? null;
    if (flags.json) {
      const list = id ? [governById(id)].filter(Boolean) : governFor(rows);
      console.log(JSON.stringify(list, null, 2));
      return;
    }
    if (id) {
      const entry = governById(id);
      if (!entry) fail("没有这个治理入口：" + id + "（用 deed govern 列出当前可用的）");
      if (flags.start) {
        open(["--goal", entry.goal]);
        plan([]);
        return;
      }
      printOne(entry, rows, doc);
      return;
    }
    const list = governFor(rows);
    if (list.length === 0) {
      console.log("治理 · 没有需要处理的检查项；deed govern <id> 可主动查看一个入口");
      return;
    }
    for (const entry of list) printOne(entry, rows, doc);
    console.log("只选中一个入口时：deed govern <id>");
  });
}
