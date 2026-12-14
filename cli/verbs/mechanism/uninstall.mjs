// cli/verbs/mechanism/uninstall.mjs：卸下一条机制——还在启用就先让它停用，旧事件照旧可读。
import { fail } from "../../session.mjs";
import { cardOf, write } from "./shared.mjs";

export default function uninstall({ flags, doc, enabled, id }) {
  const one = cardOf(id);
  const saved = doc.mechanisms?.[id];
  if (saved?.installed === false) {
    console.log("机制 " + id + " 本来就没装");
    return;
  }
  if (enabled.has(id)) fail("先停用再卸下：" + id);
  const why = String(flags.why ?? "").trim() || "deed mechanism uninstall " + id;
  write(flags, { k: "mechanism.change", id, action: "uninstall", version: one.version, why, by: "user" });
  console.log("机制 · uninstall · " + id + " · 已卸下；旧事件仍可读");
}
