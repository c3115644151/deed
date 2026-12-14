// cli/verbs/check/shared.mjs：体检的几个动作共用的一小截——那一列符号、诊断分组那一屏、账本读不动时的那句。
import { diagnose } from "../../../core/checks/catalog.mjs";

export const MARK = { pass: "✓", fail: "✗", na: "—" };

export const printDiagnosis = (rows, { declared, shape, json }) => {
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

// 账本读不动的时候，别的检查都没有输入：交一句能照抄的修法，并把退出码定成红。
export const unreadable = () => {
  console.log("\n账本无法读取：先用 deed check --ledger 定位文件、行号与修法，再判断这个工作区是否构成项目。");
  process.exitCode = 1;
};
