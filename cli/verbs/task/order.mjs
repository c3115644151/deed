// cli/verbs/task/order.mjs：同段里谁先做。它只决定印出来的顺序，不进门也不进结论。
import { taskOf } from "../../../core/facts/task.mjs";
import { sessionById } from "../../../core/mechanisms/executors/session.mjs";
import { tasksIn } from "../../../core/policy/task.mjs";
import { fail, targetSession, transact } from "../../session.mjs";
import { redraw } from "./shared.mjs";

// 还没定下来的那几条：交过的、放弃的不参与先后。
const openIn = (one, segment) =>
  tasksIn(one, { id: segment }).filter((task) => task.status !== "done" && task.status !== "accepted" && task.status !== "dropped");

// 说到第几位：给了 --before 就是「排到那一条前面」，否则就是那个数。
const positionOf = (open, id, want, before) => {
  if (!before) {
    if (want < 1 || want > open.length) fail("这一段的先后是 1 到 " + open.length + "：deed task reorder " + id + " 1 ～ " + open.length);
    return want;
  }
  if (!open.some((task) => task.id === before))
    fail("同一段里没有还没做的 " + before + "：能排到它前面的有 " + (open.map((task) => task.id).join("、") || "（一条都没有）"));
  return open.filter((task) => task.id !== id).findIndex((task) => task.id === before) + 1;
};

export default function reorder({ flags, words, one }) {
  const id = String(words[1] ?? "").trim();
  if (!id) fail("要指定哪一条：deed task reorder T3 1（排到第 1 位），或 deed task reorder T3 --before T5");
  const before = String(flags.before ?? "").trim();
  const want = before ? null : Number.parseInt(String(words[2] ?? "").trim(), 10);
  if (!before && !Number.isInteger(want)) fail("排到第几位要写一个整数：deed task reorder T3 1（第 1 位），或 --before T5（排到 T5 前面）");
  if (before === id) fail("排到自己前面就不必了：--before 要给另一条");
  // 先后只在同一段里说：跨段的先后由段位决定（谁在接收交付），不由这个数决定。
  const segment = taskOf(one, id).segment;
  const open = openIn(one, segment);
  const order = positionOf(open, id, want, before);
  const { doc: after } = transact(flags, (doc) => {
    const now = targetSession(doc, flags);
    return { k: "task.order", s: now.id, id, order };
  });
  const home = sessionById(after, one.id);
  redraw(home);
  console.log("先后 · " + id + " · 第 " + order + " 位：" + openIn(home, taskOf(home, id).segment).map((task) => task.id).join(" → "));
}