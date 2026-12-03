// name: 会话的名字——档案靠它被检索，不是靠编号。
//
// 开一期时只有编号顶着（列表里用编号），讨论结束、计划定下来那一刻改成一句话名，签收时人可以再改一次。
// 不带参数就报现在那个名字：问「它叫什么」不该逼着人先想起来怎么问。
import { sessionById } from "../../core/policy/session.mjs";
import { load, parse, targetSession, transact, fail } from "../session.mjs";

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
  transact(flags, () => ({
    k: "session.name",
    s: one.id,
    text,
    by: "agent",
  }));
  console.log("名字 · " + one.id + " · " + text);
}
