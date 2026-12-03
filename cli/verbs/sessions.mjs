// sessions: 档案库的一眼——哪些在活跃、哪些等签收、哪些已经归档。
//
// 三段的界线是算出来的（D76），不是谁设的：手上还有活的是活跃（有段没关、或有未做条目），
// 一条不剩的是等签收；已经结束的是归档。归档不是回收站，随时可以回来查。
import { currentSession, nameOf } from "../../core/policy/session.mjs";
import { load, parse } from "../session.mjs";

const when = (at) => (at ? at.slice(5, 16).replace("T", " ") : "—");
// 空会话（还没有段、也没有条目）也是活跃的：它正在被讨论，不是等着人签字的东西。
const hasWork = (one) =>
  one.segments.some((seg) => seg.closedAt === null) ||
  one.tasks.some((task) => task.status === "todo") ||
  (one.segments.length === 0 && one.tasks.length === 0);

// 一条会话的一行：号 · 名字 · 主人 · 手上的活。名字没有时用编号顶着，档案一样能被指到。
const line = (one) => {
  const open = one.segments.filter((seg) => seg.closedAt === null).length;
  const todo = one.tasks.filter((task) => task.status === "todo").length;
  const tail = one.closedAt === null ? open + " 段开着 · " + todo + " 条没做" : when(one.closedAt);
  // 名字只说一次：没有名字时编号已经在前面了，再印一遍只是噪音。
  const named = one.name?.text ? " · " + one.name.text : "";
  return "  " + one.id + named + " · " + (one.own ?? "（没记主人）") + " · " + tail;
};

const block = (title, rows) => {
  console.log(title + " · " + rows.length);
  for (const one of rows) console.log(line(one));
};

export default function sessions(argv) {
  parse(argv, "sessions");
  const { doc } = load();
  const all = doc.sessions;
  // 活跃：手上有活的那一期。换人行事的空档里可能两个都敞着，也照实列。
  const live = all.filter((one) => one.closedAt === null && hasWork(one));
  const waiting = all.filter((one) => one.closedAt === null && !hasWork(one));
  const filed = all.filter((one) => one.closedAt !== null);
  block("活跃", live);
  block("等签收", waiting);
  block("归档", filed);
  const now = currentSession(doc);
  if (now) console.log("", "现在这一期 · " + now.id + " · " + nameOf(now));
}
