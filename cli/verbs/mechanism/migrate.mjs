// cli/verbs/mechanism/migrate.mjs：把一条机制挪到这一版的规则上，账本里记下从哪一版到哪一版。
import { fail } from "../../session.mjs";
import { cardOf, write } from "./shared.mjs";

export default function migrate({ flags, doc, id }) {
  const one = cardOf(id);
  if (doc.mechanisms?.[id]?.installed === false) fail("先安装再迁移：" + id);
  const current = doc.mechanisms?.[id]?.version ?? null;
  if (current === one.version) {
    console.log("机制 " + id + " 已经是第 " + one.version + " 版");
    return;
  }
  const why = String(flags.why ?? "").trim() || "deed mechanism migrate " + id;
  write(flags, { k: "mechanism.change", id, action: "migrate", version: one.version, why, by: "user" });
  console.log("机制 · migrate · " + id + " · 从 " + (current ?? "未记") + " 到 " + one.version);
}
