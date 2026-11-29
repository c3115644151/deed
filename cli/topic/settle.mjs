// cli/topic/settle.mjs：把议题定下来（成立），或者锁它的出口。两条都是账本上的一行。
// 标了「等你确认」（hold）的议题，出口只看人按的那一下——命令行在这里停手，指到面板。
import { fail, transact } from "../session.mjs";
import { topicOf as one } from "./look.mjs";

const READY = (t, verb) => {
  if (verb === "establish" && t.state !== "draft") fail("议题 " + t.id + " 已经" + (t.state === "established" ? "成立" : "锁定") + "：不必再成立一次");
  if (verb === "release" && t.state !== "established") fail("议题 " + t.id + " 还没成立：先 deed topic " + t.id + " --establish");
};

export function settleTopic(flags, head) {
  const topic = one(head);
  const verb = flags.release ? "release" : "establish";
  READY(topic, verb);
  if (verb === "release" && topic.hold) fail("议题 " + head + " 等你确认出口：面板上按那一下（deed panel）");
  const { ev } = transact(flags, (doc0) => {
    const session = doc0.sessions.at(-1);
    const base = { s: session.id, id: head, by: "agent", via: "cmd" };
    if (verb === "release") return { k: "topic.release", ...base };
    return { k: "topic.establish", ...base, body: topic.body, points: [...topic.points] };
  });
  console.log(verb === "release" ? "议题出口已锁定 · " + ev.id + " · 它能出口成任务了" : "议题成立 · " + ev.id + " · 报告 " + (ev.points ?? []).length + " 条要点");
}
