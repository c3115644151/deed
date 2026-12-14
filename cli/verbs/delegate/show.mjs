// cli/verbs/delegate/show.mjs：只读的两屏——--json 给机器读的那一份，和给人看的协调屏。
import { nameOf, statusOf } from "../../../core/mechanisms/executors/session.mjs";

export default function show({ flags, session, take, rows }) {
  if (flags.json) {
    console.log(JSON.stringify({ session: session.id, segment: take?.id ?? null, status: statusOf(session), tasks: rows }, null, 2));
    return;
  }
  console.log("协调 · " + session.id + (nameOf(session) === session.id ? "" : " · " + nameOf(session)) + " · " + statusOf(session));
  if (!take) {
    console.log("  没有接收交付的段：任务包只能绑定当前那一段");
    return;
  }
  console.log("  段 · " + take.id + " · 当前接收交付");
  for (const row of rows) {
    console.log(
      "  " + row.id + " · " + row.segment + " · " + row.status +
        " · " + row.title +
        (row.claim ? " · 已领 " + row.claim.worker + "（" + row.claim.paths.join("、") + "）" : ""),
    );
    console.log("    标准 · " + row.criteria);
  }
  if (rows.length === 0) console.log("  这一段没有未做的条目；已交付、已领或已放弃的只在账本里");
}
