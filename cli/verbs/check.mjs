import fs from "node:fs";
import path from "node:path";
import { checkAll, checkStands, offNow, projectState } from "../../core/mechanisms/executors/checks.mjs";
import { auditMechanisms } from "../../core/mechanisms/audit.mjs";
import { resolve } from "../../core/mechanisms/host.mjs";
import { enabledOf } from "../../core/mechanisms/state.mjs";
import { EVENT_KINDS } from "../../core/events/index.mjs";
import { NODE_IDS } from "../../core/mechanisms/nodes.mjs";
import { SPEC } from "../spec.mjs";
import { currentVersion } from "../../lib/version.mjs";
import { treeOf } from "../../lib/tree.mjs";
import { ROOT, guard, load, parse } from "../session.mjs";
import { checkGates, checkLedger } from "../ledger.mjs";

const MARK = { pass: "✓", fail: "✗", na: "—" };

export default function check(argv) {
  // 体检：三件事共用这一个入口——项目状态（默认）、账本能不能重放（--ledger）、
  // 宿主配置的门（--gates）。它不改任何东西；账本坏了或门没过时退出码是 1，
  // 因为这两样是"这个工作区还成不成立"，不是"通过了几条"。
  const { flags, words } = parse(argv, "check");
  guard(() => {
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
      const standing = projectState(doc, tree, ledger, { stands: !all });
      console.log(
        standing.declared
          ? "项目 · " + standing.shape + " · " + standing.passed + "/" + standing.total + " 条通过"
          : "项目 · 未声明（工作区模式：三种状态照常生效，项目级检查不适用）",
      );
      const rows = all ? checkAll(doc, tree, ledger) : checkStands(doc, tree, ledger);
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
