// cli/verbs/mechanism/list.mjs：只读的清单——每条机制在不在、启没启用、默认是什么。
import { MECHANISMS } from "../../../core/mechanisms/registry.mjs";
import { mechanismState } from "../../../core/mechanisms/state.mjs";

export default function list({ doc, enabled }) {
  console.log("");
  console.log("机制 · " + MECHANISMS.length + " 条 · 启用 " + enabled.size);
  for (const one of mechanismState(doc)) {
    console.log("  " + (!one.installed ? "✗" : one.on ? "✓" : "—") + " " + one.id + " · " + one.tier + " · 默认 " + one.default + (one.installed ? "" : " · 未装"));
  }
}
