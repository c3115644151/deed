// cli/verbs/check/diagnose.mjs：默认那一屏——先读账本与树，再按 --self / --all / 项目诊断三选一。
import { projectState } from "../../../core/mechanisms/executors/checks.mjs";
import { treeOf } from "../../../lib/tree.mjs";
import { ROOT, load } from "../../session.mjs";
import everything from "./all.mjs";
import gate from "./gate.mjs";
import project from "./project.mjs";
import self from "./self.mjs";

export default function diagnose({ flags }) {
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
  const ctx = { flags, doc, tree, ledger, standing };
  if (flags.gate) return gate(ctx);
  if (flags.self) return self(ctx);
  if (all) return everything(ctx);
  return project(ctx);
}
