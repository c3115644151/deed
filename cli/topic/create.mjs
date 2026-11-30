// cli/topic/create.mjs：把一个还没成立的议题写进账本——标题，和它要定下来的那句正文。
// 从前议题靠"统合要点"成立；要点那一层撤掉了（讨论层的重构留到后面），
// 所以议题现在只认正文：它本身就是那句话，不再从一堆碎片里拼出来。
import { fail, nextId, transact } from "../session.mjs";

const SWITCHES = new Set(["release", "establish"]);

export function createTopic(flags, head, words) {
  // 这两个词是开关，不是标题：写成标题会悄悄建出一个叫 release 的议题。
  if (SWITCHES.has(head)) fail("deed topic " + head + " 后面要跟议题号：deed topic I1 --" + head + "；新建议题写标题");
  const title = flags.title ?? (head && !/^I\d+$/u.test(head) ? head : words.join(" ").trim());
  if (!title) fail("议题要有标题：deed topic 标题 --body 这一条要定下来的那句话");
  if (!flags.body) fail("议题要写清它要定下来的是什么：--body …");
  const points = [];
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
      // 「这一条要等你点头」：标上之后，出口只能由人在面板上按。
      ...(flags.hold ? { hold: true } : {}),
    };
  });
  console.log("议题草稿 · " + ev.id + " · " + ev.title);
  console.log(flags.hold ? "  等你确认之后才谈出口：deed panel" : "  下一步 · deed topic " + ev.id + " --establish");
}
