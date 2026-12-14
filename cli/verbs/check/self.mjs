// cli/verbs/check/self.mjs：只对 deed 自己成立的那几条（维护者自检，不进入用户项目体检）。
import { checkAll } from "../../../core/mechanisms/executors/checks.mjs";
import { LAYERS } from "../../../core/checks/catalog.mjs";
import { printDiagnosis } from "./shared.mjs";

export default ({ flags, doc, tree, ledger, standing }) => {
  const rows = checkAll(doc, tree, ledger).filter((one) => LAYERS[one.id]?.layer === "self");
  printDiagnosis(rows, { declared: standing.declared, shape: standing.shape, json: flags.json });
};
