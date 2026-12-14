// cli/verbs/check/project.mjs：项目诊断那一屏——只看「接管得了」的那几条，每条都带出口。
import { checkProject } from "../../../core/mechanisms/executors/checks.mjs";
import { printDiagnosis, unreadable } from "./shared.mjs";

export default ({ flags, doc, tree, ledger, standing }) => {
  printDiagnosis(checkProject(doc, tree, ledger), { declared: standing.declared, shape: standing.shape, json: flags.json });
  if (ledger.ok) return;
  unreadable();
};
