// cli/verbs/session/rename.mjs：名字。档案靠它被检索，不是靠编号。
// 开一期时只有编号顶着，讨论定了再改成一句话名；名字写进账本之后，目录跟着改。
import path from "node:path";
import { sessionById } from "../../../core/mechanisms/executors/session.mjs";
import { syncName } from "../../../lib/session-dir.mjs";
import { ROOT, fail, load, transact } from "../../session.mjs";
import { ID, pick } from "./id.mjs";

const relDir = (dir) => "./" + path.relative(ROOT, dir).split(path.sep).join("/");

export default function rename({ flags, words }) {
  const head = words[0] ?? "";
  const rest = ID.test(head) ? words.slice(1) : words;
  const text = String(flags.name === true ? "" : flags.name ?? "").trim() || rest.join(" ").trim();
  const { doc } = load();
  const one = pick(doc, head, flags);
  if (!one) fail("账本里没有这一期：" + head);
  if (!text) {
    console.log("名字 · " + one.id + " · " + (one.name?.text ?? '（还没有名字：deed session --name "一句话的档案名"）'));
    return;
  }
  if (one.name?.text === text) {
    console.log("名字 · " + one.id + " · 还是这一个");
    return;
  }
  const { doc: after } = transact(flags, () => ({ k: "session.name", s: one.id, text, by: "agent" }));
  // 名字写进账本之后，目录跟着改：账本只认编号，目录名是派生出来的那一层。
  const home = sessionById(after, one.id) ?? one;
  const dir = relDir(syncName(ROOT, home));
  // 目录名是名字规范化之后的（空白折成短横、系统不收的字符换成短横）：说清楚，别让人以为名字被打坏了。
  console.log(
    "名字 · " + one.id + " · " + text + " · 目录 " + dir + (/\s/u.test(text) ? "（目录名按名字规范化过：空白折成短横）" : ""),
  );
}
