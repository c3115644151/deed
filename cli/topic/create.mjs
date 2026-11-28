// cli/topic/create.mjs：把一个还没成立的议题写进账本——标题、统合后的正文、它统合了哪几条要点。
// 要点在被统合前必须是「没被别处收编」的：同一句想法不该同时属于两个议题。
import { fail, nextId, transact } from "../session.mjs";

export function createTopic(flags, head, words) {
  if (head === "release" || head === "establish")
    fail("议题的成立与出口在面板上按：命令行没有这条路（deed topic 标题 --points … 才是新建议题）");
  const title = flags.title ?? (head && !/^I\d+$/u.test(head) ? head : words.join(" ").trim());
  if (!title) fail("议题要有标题：deed topic 标题 --points P1,P2 --body 统合后的正文");
  if (!flags.body) fail("议题要把要点统合成正文：--body …");
  const points = String(flags.points ?? "").split(/[，,]/u).map((one) => one.trim()).filter(Boolean);
  if (points.length === 0) fail("议题要写清统合了哪几条要点：--points P1,P2；散着的想法先 deed point 记下来");
  const { ev } = transact(flags, (doc0) => {
    const session = doc0.sessions.at(-1);
    if (!session) fail("这个工作区还没有会话：先 deed say 记一轮");
    if (session.closeKind) fail("这一期已经结束：先记一轮，会话自己开新一期");
    for (const id of points) {
      const p = (session.points ?? []).find((one) => one.id === id);
      if (!p) fail("账本里没有要点 " + id + "：议题不能统合不存在的句子");
      if (p.absorbedBy) fail("要点 " + id + " 已经被 " + p.absorbedBy + " 收编：同一句不能统合两次");
    }
    return {
      k: "topic.create", s: session.id, id: flags.id ?? nextId(doc0, "I"),
      title, body: String(flags.body), points, by: "agent",
    };
  });
  console.log("议题草稿 · " + ev.id + " · " + ev.title + " · 统合 " + points.length + " 条要点");
  console.log("  成立与出口都在面板上按：deed panel");
}
