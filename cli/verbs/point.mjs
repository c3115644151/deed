import { parse, transact, fail, guard } from "../session.mjs";
import { checkPoint } from "../point/check.mjs";
import { targetOf } from "../point/target.mjs";

export default function point(argv) {
  const [head, ...rest] = argv;
  const { flags, words } = parse(rest, "point");
  guard(() => {
    const update = head && /^P\d+$/u.test(head) ? head : null;
    const text = (update ? words : [head, ...words]).join(" ").trim();
    if (!text) fail("要点要写清这一轮留下了什么：deed point …；改已有的用 deed point P1 新内容");
    const { ev } = transact(flags, (doc0) => {
      const session = doc0.sessions.at(-1);
      if (!session) fail("这个工作区还没有会话：先 deed say 记一轮，会话自己开出来");
      if (session.closeKind) fail("这一期已经结束：先记一轮，会话自己开新一期");
      const { id, existing } = targetOf(doc0, session, update);
      const topic = flags.topic ?? existing?.topic ?? null;
      checkPoint(session, update, existing, topic);
      return {
        k: "point.add", s: session.id, id, text,
        topic: topic ?? null, ...(update ? { replaces: update } : {}),
      };
    });
    console.log("要点 · " + ev.id + " · " + text + (update ? "（已更新）" : "") + (ev.topic ? " · 挂在 " + ev.topic : ""));
  });
}
