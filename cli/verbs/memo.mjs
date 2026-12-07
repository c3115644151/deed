// memo: 随手记一条，攒在 .deed/memo.md；做完手头这件再统一处置（D69）。
//
// 不带参数就报现在有几条、是哪几条；`--clear` 清空。它不挡任何一步，也不进账本。
import { clearMemo, addMemo, readMemo } from "../../lib/memo.mjs";
import { ROOT, parse } from "../session.mjs";

export default function memo(argv) {
  const { flags, words } = parse(argv, "memo");
  if (flags.clear) {
    clearMemo(ROOT);
    console.log("备忘 · 已清空");
    return;
  }
  const text = words.join(" ").trim();
  if (text) addMemo(ROOT, text);
  const rows = readMemo(ROOT);
  console.log("备忘 · " + rows.length + " 条");
  for (const one of rows) console.log("  - " + one);
}
