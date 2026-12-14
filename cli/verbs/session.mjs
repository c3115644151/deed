// 会话：档案库的概览，以及「给这一期起名字 / 换焦点」这两件事。
//
// 三条路都在一个动词下面（从前是 sessions / name / focus 三个）：它们是同一件事的三个动作——
// 看有哪些档案、给其中一份一个名字、把焦点挪到其中一份。读者不必先记住三个动词。
//   deed session            档案库概览：活跃、等签收、归档三段（和从前 deed sessions 一样）
//   deed session S02        把焦点移到这份档案（和从前 deed focus S02 一样）
//   deed session --name "…" 给这一期（或 --session S02 点名那一期）起名字
//
// 不带 --name、带一个 S 开头的号，就是「聚焦」；这正好是 focus 那条路，所以旧写法不用背新的。
import path from "node:path";
import { currentSession, nameOf, phaseOf, sessionById, statusOf } from "../../core/mechanisms/executors/session.mjs";
import { syncName } from "../../lib/session-dir.mjs";
import { stamp0 } from "../../lib/format.mjs";
import { memoReminder } from "../../lib/memo.mjs";
import { ROOT, load, parse, targetSession, transact, fail } from "../session.mjs";

const when = (at) => stamp0(at);
const PHASE = { discuss: "讨论", execute: "执行", accept: "验收", archived: "归档", idle: "—" };
const ID = /^S\d+$/u;
const relDir = (dir) => "./" + path.relative(ROOT, dir).split(path.sep).join("/");

const line = (one) => {
  const open = one.segments.filter((seg) => seg.closedAt === null).length;
  const todo = one.tasks.filter((task) => task.status === "todo").length;
  const tail = statusOf(one) === "archived" ? when(one.closedAt) : open + " 段未关闭 · " + todo + " 条未做";
  const named = one.name?.text ? " · " + one.name.text : "";
  return "  " + one.id + named + " · " + PHASE[phaseOf(one)] + " · " + tail;
};

const overview = (doc, flags = {}) => {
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
};

// 名字：档案靠它被检索，不是靠编号。开一期时只有编号顶着，讨论定了再改成一句话名。
const rename = (flags, words) => {
  const head = words[0] ?? "";
  const rest = ID.test(head) ? words.slice(1) : words;
  const text = String(flags.name === true ? "" : flags.name ?? "").trim() || rest.join(" ").trim();
  const { doc } = load();
  const one = ID.test(head) ? sessionById(doc, head) : targetSession(doc, flags);
  if (!one) fail("账本里没有这一期：" + head);
  if (!text) {
    console.log("名字 · " + one.id + " · " + (one.name?.text ?? '（还没有名字：deed session --name "一句话的档案名"）'));
    return;
  }
  if (one.name?.text === text) {
    console.log("名字 · " + one.id + " · 还是这一个");
    return;
  }
  const { doc: after } = transact(flags, () => ({ k: "session.name", s: one.id, text, by: "agent" }));
  // 名字写进账本之后，目录跟着改：账本只认编号，目录名是派生出来的那一层。
  const home = sessionById(after, one.id) ?? one;
  const dir = relDir(syncName(ROOT, home));
  // 目录名是名字规范化之后的（空白折成短横、系统不收的字符换成短横）：说清楚，别让人以为名字被打坏了。
  console.log("名字 · " + one.id + " · " + text + " · 目录 " + dir + (/\s/u.test(text) ? "（目录名按名字规范化过：空白折成短横）" : ""));
};

// 焦点：同时只有一份；归档的也能指回来，指回来就是接着用它。
const focus = (flags, id) => {
  const { doc } = transact(flags, () => ({ k: "focus", s: null, id }));
  const home = sessionById(doc, id);
  const name = nameOf(home);
  console.log("焦点 · " + home.id + (name === home.id ? "" : " · " + name));
  if (!home.name) console.log('  这个名字还没定：deed session --name "一句话的档案名"（定名之后目录名也跟着改）');
  const memo = memoReminder(ROOT);
  if (memo) console.log("  " + memo);
};

export default function session(argv) {
  const { flags, words } = parse(argv, "session");
  const head = String(words[0] ?? "").trim();
  if (flags.name !== undefined || flags.rename !== undefined) return rename(flags, words);
  if (ID.test(head) || flags.session !== undefined) {
    const id = ID.test(head) ? head : String(flags.session).trim();
    if (!id) fail("要指定哪一份档案：deed session S02（不带号就是档案库概览）");
    return focus(flags, id);
  }
  const { doc } = load();
  return overview(doc, flags);
}