// name: 会话的名字——档案靠它被检索，不是靠编号。
//
// 开一期时只有编号顶着（列表里用编号），讨论结束、计划定下来那一刻改成一句话名，签收时人可以再改一次。
// 不带参数就报现在那个名字：问「它叫什么」不该逼着人先想起来怎么问。
import path from "node:path";
import { sessionById } from "../../core/mechanisms/executors/session.mjs";
import { syncName } from "../../lib/session-dir.mjs";
import { load, parse, targetSession, transact, fail, ROOT } from "../session.mjs";

const relDir = (dir) => "./" + path.relative(ROOT, dir).split(path.sep).join("/");

// 第一个词是会话号（S04）就当它是「给哪一期改名」，otherwise 是名字本身。
const ID = /^S\d+$/u;

export default function name(argv) {
  const { flags, words } = parse(argv, "name");
  const head = words[0] ?? "";
  const rest = ID.test(head) ? words.slice(1) : words;
  const text = rest.join(" ").trim();
  const { doc } = load();
  const one = ID.test(head) ? sessionById(doc, head) : targetSession(doc, flags);
  if (!one) fail("账本里没有这一期：" + head);
  if (!text) {
    console.log("名字 · " + one.id + " · " + (one.name?.text ?? "（还没有名字：deed name \"一句话的档案名\"）"));
    return;
  }
  if (one.name?.text === text) {
    console.log("名字 · " + one.id + " · 还是这一个");
    return;
  }
  const { doc: after } = transact(flags, () => ({
    k: "session.name",
    s: one.id,
    text,
    by: "agent",
  }));
  // 名字写进账本之后，目录跟着改：账本只认编号，目录名是派生出来的那一层。
  const home = sessionById(after, one.id) ?? one;
  console.log("名字 · " + one.id + " · " + text + " · " + relDir(syncName(ROOT, home)));
}
