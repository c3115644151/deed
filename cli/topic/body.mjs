// cli/topic/body.mjs：给一个还没成立的议题补正文，也可以换它统合的要点。
// 成立之后正文不往回改：历史是账本写下的，不是草稿改出来的。
import { transact, fail } from "../session.mjs";
import { topicOf as one } from "./look.mjs";

export function updateBody(flags, head) {
const t = one(head);
if (t.state !== "draft") fail("议题 " + t.id + " 已经" + (t.state === "established" ? "成立" : "锁定") + "：正文不往回改");
const points = String(flags.points ?? "").split(/[，,]/u).map((one) => one.trim()).filter(Boolean);
const { ev } = transact(flags, (doc0) => {
  const session = doc0.sessions.at(-1);
  const topic = (session?.topics ?? []).find((one) => one.id === head);
  if (!topic) fail("账本里没有议题 " + head);
  const named = points.length ? points : topic.points;
  for (const id of named) {
    const p = (session.points ?? []).find((one) => one.id === id);
    if (!p) fail("账本里没有要点 " + id);
    if (p.absorbedBy && p.absorbedBy !== topic.id) fail("要点 " + id + " 已经被 " + p.absorbedBy + " 收编");
  }
  return {
    k: "topic.create", s: session.id, id: topic.id,
    title: flags.title ?? topic.title, body: String(flags.body),
    points: [...new Set([...topic.points, ...named])],
    by: "agent",
    replaces: topic.id,
  };
});
console.log("议题草稿 · " + ev.id + " · 正文已更新 · " + ev.points.length + " 条要点");
return;
}