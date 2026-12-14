// cli/verbs/check/gate.mjs：提交前那道门——同一份诊断，没有红项一声不吭，有红项退出 1。
//
// 它是给人挂到 git pre-commit 上的那个出口（deed hook install 写的就是 deed check --gate）。
// 通过时不印任何字：hook 每次提交都会跑它，一声不吭才是对的；有红项才把那几条连出口一起印出来。
import { LAYERS } from "../../../core/checks/catalog.mjs";
import { checkAll, checkProject } from "../../../core/mechanisms/executors/checks.mjs";
import { printDiagnosis, unreadable } from "./shared.mjs";

// 范围跟着别的开关走：--self 只判 self 层，--all 是 13 条全貌，不带是项目诊断那一屏。
const rowsOf = (flags, doc, tree, ledger) => {
  const all = checkAll(doc, tree, ledger);
  if (flags.self) return all.filter((one) => LAYERS[one.id]?.layer === "self");
  if (flags.all) return all;
  return checkProject(doc, tree, ledger);
};

export default function gate({ flags, doc, tree, ledger, standing }) {
  if (!ledger.ok) return unreadable();
  const rows = rowsOf(flags, doc, tree, ledger);
  const bad = rows.filter((one) => one.verdict === "fail");
  if (bad.length === 0) return;
  printDiagnosis(rows, { declared: standing.declared, shape: standing.shape, json: flags.json });
  console.log("体检拦住了这次提交：" + bad.length + " 条红项。修完再交；要只放过这一次：git commit --no-verify");
  process.exitCode = 1;
}