// cli/verbs/check/govern.mjs：治理入口——先看有哪些入口，再看其中一个的步骤；--start 真的开一期。
import { checkProject } from "../../../core/mechanisms/executors/checks.mjs";
import { governById, governFor } from "../../../core/checks/catalog.mjs";
import { nextPhase } from "../../../core/facts/roadmap.mjs";
import { treeOf } from "../../../lib/tree.mjs";
import { ROOT, fail, load } from "../../session.mjs";
import open from "../open.mjs";
import plan from "../plan.mjs";

// 治理入口：体检负责发现问题，这里给问题一个可执行的出口（从前是 deed govern）。
// 两种用法是同一件事的两步——先看有哪些入口，再看其中一个的步骤；--start 才真的开一期。
const printEntry = (entry, rows, doc) => {
  const failed = rows.filter((one) => entry.checks.includes(one.id) && one.verdict === "fail");
  console.log("治理 · " + entry.id + " · " + entry.title);
  console.log("  目标 · " + entry.goal);
  if (failed.length > 0) console.log("  依据 · " + failed.map((one) => one.title).join("；"));
  else console.log("  依据 · 当前没有红项，可作为计划动作主动执行");
  console.log("  步骤");
  for (const step of entry.steps) console.log("    - " + step);
  const phase = doc?.roadmap ? doc.roadmap.active ?? nextPhase(doc.roadmap)?.id ?? null : null;
  const start = doc?.roadmap && !phase
    ? 'deed phase add P1 --title "…"，再 deed open --goal "' + entry.goal + '"'
    : "deed open " + (phase ? "--phase " + phase + " " : "") + '--goal "' + entry.goal + '"';
  console.log("  开始 · " + start + "（或 deed check --govern " + entry.id + " --start 直接开一期）");
};

export default function govern({ flags, words }) {
  const { doc } = load();
  const rows = checkProject(doc, treeOf(ROOT));
  const id = typeof flags.govern === "string" && flags.govern !== "true" ? String(flags.govern) : words[0] ?? null;
  if (id) {
    const entry = governById(id);
    if (!entry) fail("没有这个治理入口：" + id + "（用 deed check --govern 列出当前可用的）");
    if (flags.start) {
      open(["--goal", entry.goal]);
      plan([]);
      return;
    }
    printEntry(entry, rows, doc);
    return;
  }
  const list = governFor(rows);
  if (list.length === 0) {
    console.log("治理 · 没有需要处理的检查项；deed check --govern <id> 可主动查看一个入口");
    return;
  }
  for (const entry of list) printEntry(entry, rows, doc);
  console.log("只选中一个入口时：deed check --govern <id>");
}
