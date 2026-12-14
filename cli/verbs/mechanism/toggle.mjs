// cli/verbs/mechanism/toggle.mjs：启用与停用——同一段顺序，靠 action 区分；停用带 --force 会连带它撑着的那些。
import { MECHANISMS, mechanismById } from "../../../core/mechanisms/registry.mjs";
import { disableImpact } from "../../../core/mechanisms/host.mjs";
import { fail, transactMany } from "../../session.mjs";
import { cardOf } from "./shared.mjs";

export default function toggle({ flags, doc, enabled, id }, action) {
  const one = cardOf(id);
  const next = new Set(enabled);
  if (action === "enable") {
    if (doc.mechanisms?.[id]?.installed === false) fail("先安装再启用：" + id);
    const missing = (one.requires ?? []).filter((need) => !enabled.has(need));
    if (missing.length > 0) fail("要启用 " + id + "，先启用：" + missing.join("、"));
    next.add(id);
  } else {
    if (!enabled.has(id)) {
      console.log("机制 " + id + " 本来就没启用");
      return;
    }
    const impact = disableImpact(id, MECHANISMS, enabled);
    if (impact.length > 0 && !flags.force)
      fail("停用 " + id + " 会带走：" + impact.join("、") + "；确认要一并停用就加 --force");
    next.delete(id);
    if (flags.force) for (const need of impact) next.delete(need);
  }

  const why = String(flags.why ?? "").trim() || "deed mechanism " + action + " " + id;
  const touched = action === "disable" && flags.force ? [id, ...disableImpact(id, MECHANISMS, enabled)] : [id];
  transactMany(flags, () => touched.map((oneId) => {
    const card = mechanismById(oneId);
    return {
      k: "mechanism.change",
      id: oneId,
      action,
      version: card?.version ?? 1,
      why: oneId === id ? why : why + " · 一并停用",
      by: "user",
    };
  }));
  console.log("机制 · " + action + " · " + id + " · 现在启用 " + next.size + " 条");
  if (action === "disable" && flags.force) console.log("  一并停用 · " + touched.slice(1).join("、"));
}
