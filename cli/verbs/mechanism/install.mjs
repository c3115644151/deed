// cli/verbs/mechanism/install.mjs：把一条机制装回来（只写账本，装上之后还要 enable 才生效）。
import { cardOf, write } from "./shared.mjs";

export default function install({ flags, doc, id }) {
  const one = cardOf(id);
  const saved = doc.mechanisms?.[id];
  if (!saved || saved.installed !== false) {
    console.log("机制 " + id + " 已经装上");
    return;
  }
  const why = String(flags.why ?? "").trim() || "deed mechanism install " + id;
  write(flags, { k: "mechanism.change", id, action: "install", version: one.version, why, by: "user" });
  console.log("机制 · install · " + id + " · 已装上，用 enable 启用");
}
