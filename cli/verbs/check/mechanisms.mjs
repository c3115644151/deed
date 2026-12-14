// cli/verbs/check/mechanisms.mjs：机制自检——每张卡、每个节点、每个动词、每个文件在不在，装配能不能过。
import fs from "node:fs";
import path from "node:path";
import { auditMechanisms } from "../../../core/mechanisms/audit.mjs";
import { resolve } from "../../../core/mechanisms/host.mjs";
import { enabledOf } from "../../../core/mechanisms/state.mjs";
import { EVENT_KINDS } from "../../../core/events/index.mjs";
import { NODE_IDS } from "../../../core/mechanisms/nodes.mjs";
import { SPEC } from "../../spec.mjs";
import { ROOT, load } from "../../session.mjs";
import { MARK } from "./shared.mjs";

export default function mechanisms() {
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
  const assembly = resolve({ enabled });
  console.log("");
  console.log("装配 · " + (assembly.ok ? "通过" : "未通过") + " · " + assembly.order.join(" → "));
  for (const one of assembly.problems) console.log("  " + MARK.fail + " " + one.detail);
  if (rows.some((one) => !one.ok) || !assembly.ok) process.exitCode = 1;
}
