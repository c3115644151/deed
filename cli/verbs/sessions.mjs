// sessions: 档案库概览——哪些在活跃、哪些等签收、哪些已经归档。
//
// 三段的界线是算出来的（D76），不是谁设的：还有待办条目的是活跃（有段未关闭、或有未做条目），
// 一条不剩的是等签收；已经结束的是归档。归档不是回收站，随时可以回来查。
import { currentSession, nameOf, phaseOf, statusOf } from "../../core/mechanisms/executors/session.mjs";
import { load, parse } from "../session.mjs";
import { stamp0 } from "../../lib/format.mjs";

const when = (at) => stamp0(at);
// 三种状态由 policy 算（statusOf），这一屏不再自己推一遍：活跃 / 待签收 / 归档。
// 归档不是回收站：它还聚焦着就还是"现在这一份"，指回来就接着写。
const PHASE = { discuss: "讨论", execute: "执行", accept: "验收", archived: "归档", idle: "—" };

// 一条档案的一行：号 · 名字 · 状态 · 阶段 · 待办条目。没有名字时用编号指代。
const line = (one) => {
  const open = one.segments.filter((seg) => seg.closedAt === null).length;
  const todo = one.tasks.filter((task) => task.status === "todo").length;
  const tail = statusOf(one) === "archived" ? when(one.closedAt) : open + " 段未关闭 · " + todo + " 条未做";
  const named = one.name?.text ? " · " + one.name.text : "";
  return "  " + one.id + named + " · " + PHASE[phaseOf(one)] + " · " + tail;
};

const block = (title, rows) => {
  console.log(title + " · " + rows.length);
  for (const one of rows) console.log(line(one));
};

export default function sessions(argv) {
  parse(argv, "sessions");
  const { doc } = load();
  const all = doc.sessions;
  const live = all.filter((one) => statusOf(one) === "active");
  const waiting = all.filter((one) => statusOf(one) === "awaiting");
  const filed = all.filter((one) => statusOf(one) === "archived");
  block("活跃", live);
  block("等签收", waiting);
  block("归档", filed);
  const now = currentSession(doc);
  if (now) {
    const name = nameOf(now);
    console.log("", "焦点 · " + now.id + (name === now.id ? "" : " · " + name) + "（deed focus S0x 换一份）");
  }
}
