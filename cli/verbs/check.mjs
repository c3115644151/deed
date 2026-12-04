import fs from "node:fs";
import path from "node:path";
import { checkAll, checkStands, offNow, projectState } from "../../core/checks.mjs";
import { currentVersion } from "../../lib/version.mjs";
import { treeOf } from "../../lib/tree.mjs";
import { ROOT, guard, load, parse } from "../session.mjs";
import { checkGates, checkLedger } from "../ledger.mjs";

const MARK = { pass: "✓", fail: "✗", na: "—" };

// 体检的历史：每跑一次追加一行（带的还是逐条结论，不是摘要）。它不进账本——账本记工作区发生过的事，
// 体检是我问过它一次；也不进 git。有这条线，「这条红了多久」「修过以后还红不红」才答得出来。
const keepHistory = (rows, standing) => {
  // 没接入的工作区不该因为「问了一句」就长出 .deed/：建那一步只属于 init。
  if (!fs.existsSync(path.join(ROOT, ".deed", "config.json"))) return;
  try {
    const dir = path.join(ROOT, ".deed", "tmp");
    fs.mkdirSync(dir, { recursive: true });
    const at = new Date().toISOString();
    const one = {
      at,
      shape: standing?.shape ?? "none",
      v: currentVersion(),
      passed: standing?.passed ?? null,
      total: standing?.total ?? null,
      rows: rows.map((row) => ({ id: row.id, verdict: row.verdict })),
    };
    fs.appendFileSync(path.join(dir, "checks.jsonl"), JSON.stringify(one) + "\n", "utf8");
  } catch {
    /* 体检的历史写不进去就算了：观察用的东西不该挡住一条正常命令。 */
  }
};

export default function check(argv) {
  // 体检：三件事共用这一个入口——项目状态（默认）、账本能不能重放（--ledger）、
  // 宿主配置的门（--gates）。它不改任何东西；账本坏了或门没过时退出码是 1，
  // 因为这两样是"这个工作区还成不成立"，不是"通过了几条"。
  const { flags, words } = parse(argv, "check");
  guard(() => {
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
          : "项目 · 没有声明（工作区模式：三种状态照常，项目级的检查不适用）",
      );
      const rows = all ? checkAll(doc, tree, ledger) : checkStands(doc, tree, ledger);
      keepHistory(rows, standing);
      for (const one of rows)
        console.log("  " + MARK[one.verdict] + " " + one.title + " · " + one.detail + (one.verdict === "fail" ? "\n      修法：" + one.fix : ""));
      // 停用的不印成「不适用」：它们不是这次没有输入，是这一版不担保。
      const off = all ? [] : offNow();
      if (off.length > 0) console.log("\n  停用 " + off.length + " 条（只对 deed 自己成立、或要靠项目先声明规矩的那一类）：" + off.join("、") + "；要看就把它们加上：deed check --all");
      if (!ledger.ok) {
        console.log("\n账本读不动：先处理那一行（deed check --ledger 给出文件、行号与唯一修法），再谈这个工作区是不是项目。");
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
