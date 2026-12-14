// cli/verbs/session/overview.mjs：档案库概览——活跃、等签收、归档三段，最后一行说焦点是谁。
import { currentSession, nameOf, phaseOf, statusOf } from "../../../core/mechanisms/executors/session.mjs";
import { stamp0 } from "../../../lib/format.mjs";

const when = (at) => stamp0(at);
const PHASE = { discuss: "讨论", execute: "执行", accept: "验收", archived: "归档", idle: "—" };

const line = (one) => {
  const open = one.segments.filter((seg) => seg.closedAt === null).length;
  const todo = one.tasks.filter((task) => task.status === "todo").length;
  const tail = statusOf(one) === "archived" ? when(one.closedAt) : open + " 段未关闭 · " + todo + " 条未做";
  const named = one.name?.text ? " · " + one.name.text : "";
  return "  " + one.id + named + " · " + PHASE[phaseOf(one)] + " · " + tail;
};

export default function overview(doc, flags = {}) {
  const all = doc.sessions;
  // 机器那一侧：同一次判断，一行 JSON。给的是每一份档案此刻的形态，不是重算一遍。
  if (flags.json) {
    const now = currentSession(doc);
    console.log(
      JSON.stringify({
        sessions: all.map((one) => ({ id: one.id, name: one.name?.text ?? null, status: statusOf(one), segments: one.segments.length, tasks: one.tasks.length })),
        focus: now?.id ?? null,
      }),
    );
    return;
  }
  for (const [title, rows] of [
    ["活跃", all.filter((one) => statusOf(one) === "active")],
    ["等签收", all.filter((one) => statusOf(one) === "awaiting")],
    ["归档", all.filter((one) => statusOf(one) === "archived")],
  ]) {
    console.log(title + " · " + rows.length);
    for (const one of rows) console.log(line(one));
  }
  const now = currentSession(doc);
  if (now) {
    const name = nameOf(now);
    console.log("", "焦点 · " + now.id + (name === now.id ? "" : " · " + name) + "（deed session S0x 换一份）");
  }
}
