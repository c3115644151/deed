import fs from "node:fs";
import path from "node:path";
import { checkAll, checkProject, offNow, projectState } from "../../core/mechanisms/executors/checks.mjs";
import { auditMechanisms } from "../../core/mechanisms/audit.mjs";
import { diagnose, LAYERS } from "../../core/checks/catalog.mjs";
import { resolve } from "../../core/mechanisms/host.mjs";
import { enabledOf } from "../../core/mechanisms/state.mjs";
import { EVENT_KINDS } from "../../core/events/index.mjs";
import { NODE_IDS } from "../../core/mechanisms/nodes.mjs";
import { SPEC } from "../spec.mjs";
import { currentVersion } from "../../lib/version.mjs";
import { treeOf } from "../../lib/tree.mjs";
import { ROOT, guard, load, parse } from "../session.mjs";
import { checkGates, checkLedger } from "../ledger.mjs";
import { governById, governFor } from "../../core/checks/catalog.mjs";
import { nextPhase } from "../../core/facts/roadmap.mjs";
import { fail } from "../session.mjs";
import open from "./open.mjs";
import plan from "./plan.mjs";

const MARK = { pass: "✓", fail: "✗", na: "—" };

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

const printDiagnosis = (rows, { declared, shape, json }) => {
  const groups = diagnose(rows);
  if (json) {
    console.log(JSON.stringify({
      project: declared ? { shape } : null,
      groups: groups.map((one) => ({
        id: one.id,
        title: one.title,
        checks: one.checks.map((check) => ({ id: check.id, title: check.title, detail: check.detail, entry: check.entry })),
      })),
    }, null, 2));
    return;
  }
  const missing = groups.reduce((sum, one) => sum + one.checks.length, 0);
  console.log(
    declared
      ? "项目 · " + shape + " · " + (missing === 0 ? "健康" : missing + " 项待处置")
      : "项目 · 未声明（工作区模式：三种状态照常生效，项目级检查不适用）",
  );
  for (const group of groups) {
    if (group.checks.length === 0) continue;
    console.log("  " + group.title + " · " + group.checks.length);
    for (const one of group.checks)
      console.log("    " + MARK.fail + " " + one.title + " · " + one.detail + "\n        出口：" + one.entry);
  }
  if (missing === 0 && declared) console.log("  没有需要处理的检查项；不把通过当成项目健康，健康由机制和会话自己维持。");
};

export default function check(argv) {
  // 体检：三件事共用这一个入口——项目诊断（默认）、账本能不能重放（--ledger）、
  // 宿主配置的门（--gates）。默认输出是诊断路由：按阻塞、债务、治理分组，每条带出口；
  // --all 保留完整的 13 条明细，供维护者看全貌。
  const { flags, words } = parse(argv, "check");
  guard(() => {
    // 治理入口（从前是 deed govern）：不写账本，除非带 --start。
    if (flags.govern !== undefined) {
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
      return;
    }
    if (flags.mechanisms) {
      let doc = null;
      try {
        doc = load().doc;
      } catch {
        // 账本读不动时，装配按默认启停算；前面的账本检查会单独说清。
      }
      const enabled = enabledOf(doc);
      const rows = auditMechanisms({
        kinds: EVENT_KINDS,
        nodes: NODE_IDS,
        verbs: Object.keys(SPEC),
        exists: (file) => fs.existsSync(path.join(ROOT, file)),
      });
      console.log("");
      console.log("机制 · " + rows.length + " 条 · 启用 " + enabled.size);
      for (const one of rows) {
        const on = enabled.has(one.id);
        console.log(
          "  " + (one.ok ? (on ? MARK.pass : "—") : MARK.fail) + " " + one.id + " · " + one.tier +
            (one.source === "builtin" ? "" : " · " + one.source) +
            (one.ok ? "" : " · " + one.bad.join("、")),
        );
      }
      const plan = resolve({ enabled });
      console.log("");
      console.log("装配 · " + (plan.ok ? "通过" : "未通过") + " · " + plan.order.join(" → "));
      for (const one of plan.problems) console.log("  " + MARK.fail + " " + one.detail);
      if (rows.some((one) => !one.ok) || !plan.ok) process.exitCode = 1;
      return;
    }
    if (!flags.ledger && !flags.gates) {
      // 账本读不动的时候，后面的检查都没有输入：先把它当作一条事实交进去，
      // 表里的第一条会红，剩下两条显示"前置没成立"，而不是假装通过率是 k/n。
      let doc = null;
      let ledger = { ok: true };
      try {
        doc = load().doc;
      } catch (error) {
        ledger = { ok: false, why: String(error?.message ?? error).split("\n")[0] };
      }
      const tree = treeOf(ROOT);
      const all = Boolean(flags.all);
      const standing = projectState(doc, tree, ledger, all ? { stands: false } : { scope: "project" });
      if (flags.self) {
        const rows = checkAll(doc, tree, ledger).filter((one) => LAYERS[one.id]?.layer === "self");
        printDiagnosis(rows, { declared: standing.declared, shape: standing.shape, json: flags.json });
        return;
      }
      if (!all) {
        printDiagnosis(checkProject(doc, tree, ledger), { declared: standing.declared, shape: standing.shape, json: flags.json });
        if (!ledger.ok) {
          console.log("\n账本无法读取：先用 deed check --ledger 定位文件、行号与修法，再判断这个工作区是否构成项目。");
          process.exitCode = 1;
          return;
        }
        return;
      }
      console.log(
        standing.declared
          ? "项目 · " + standing.shape + " · " + standing.passed + "/" + standing.total + " 条通过"
          : "项目 · 未声明（工作区模式：三种状态照常生效，项目级检查不适用）",
      );
      const rows = all ? checkAll(doc, tree, ledger) : checkProject(doc, tree, ledger);
      for (const one of rows)
        console.log("  " + MARK[one.verdict] + " " + one.title + " · " + one.detail + (one.verdict === "fail" ? "\n      修法：" + one.fix : ""));
      // 停用的不印成「不适用」：它们不是这次没有输入，是这一版不担保。
      const off = all ? [] : offNow();
      if (off.length > 0) console.log("\n  停用 " + off.length + " 条（只对 deed 自己成立、或要靠项目先声明规矩的那一类）：" + off.join("、") + "；查看全部用 deed check --all");
      if (!ledger.ok) {
        console.log("\n账本无法读取：先用 deed check --ledger 定位文件、行号与修法，再判断这个工作区是否构成项目。");
        process.exitCode = 1;
        return;
      }
      if (standing.missing.length > 0)
        console.log("\n未通过 " + standing.missing.length + " 条；它们不挡三种状态，只挡对应的项目级能力。");
      return;
    }
    if (flags.ledger) checkLedger(ROOT);
    if (flags.gates) checkGates(ROOT, words, load().doc.config ?? {});
  });
}
