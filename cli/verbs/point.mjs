import { fail } from "../session.mjs";
import { write } from "../command.mjs";
import { checkPoint } from "../point/check.mjs";
import { targetOf } from "../point/target.mjs";

// deed point：把这一轮留下的一条想法记下来，或者改已有的那一条。
export default write("point", {
  head: true,
  build: (doc0, flags, words, head) => {
    const update = head && /^P\d+$/u.test(head) ? head : null;
    const text = (update ? words : [head, ...words].filter(Boolean)).join(" ").trim();
    if (!text) fail("要点要写清这一轮留下了什么：deed point …；改已有的用 deed point P1 新内容");
    const session = doc0.sessions.at(-1);
    if (!session) fail("这个工作区还没有会话：先 deed say 记一轮，会话自己开出来");
    if (session.closeKind) fail("这一期已经结束：先记一轮，会话自己开新一期");
    const { id, existing } = targetOf(doc0, session, update);
    const topic = flags.topic ?? existing?.topic ?? null;
    checkPoint(session, update, existing, topic);
    return { k: "point.add", s: session.id, id, text, topic: topic ?? null, ...(update ? { replaces: update } : {}) };
  },
  say: (ev) => {
    console.log("要点 · " + ev.id + " · " + ev.text + ((ev.replaces ?? null) ? "（已更新）" : "") + (ev.topic ? " · 挂在 " + ev.topic : ""));
  },
});
