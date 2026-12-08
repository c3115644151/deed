// goal: 会话的目标句——一句话，能被签收判成「过去了」。可改，每次改写留一笔。
//
// 与清单第一行写的是同一条事实（goal.set）；读的地方只有一处（deed brief 与验收屏）。
// 不带参数就报现在那一句：问「目标是什么」不该逼着人先想起来怎么问。
import { printNotices } from "../../lib/notices.mjs";
import { ROOT, load, parse, targetSession, transact } from "../session.mjs";
import { ensureNotes } from "../../lib/session-dir.mjs";

export default function goal(argv) {
  const { flags, words } = parse(argv, "goal");
  const text = words.join(" ").trim();
  const { doc } = load();
  const one = targetSession(doc, flags);
  if (!text) {
    console.log(
      one.goal?.text
        ? "目标 · " + one.id + " · " + one.goal.text
        : "目标 · " + one.id + " · 还没写：deed goal \"一句话说清这件事做成什么样\"",
    );
    return;
  }
  // 同一句再写一遍不记账：改写留痕是为了看轨迹，不是为了看重复。
  if (one.goal?.text === text) {
    console.log("目标 · " + one.id + " · 还是这一句");
    return;
  }
  ensureNotes(ROOT, one);
  const { ev } = transact(flags, () => ({
    k: "goal.set",
    s: one.id,
    text,
    by: "agent",
    ...(flags.why ? { why: flags.why } : {}),
  }));
  console.log("目标 · " + ev.s + " · " + text);
  // 目标成立是「档案该定名了」的第一个节点：没定就提一次，不挡任何一步。
  printNotices(ROOT, one, "goal");
}
