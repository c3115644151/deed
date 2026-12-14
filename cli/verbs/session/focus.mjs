// cli/verbs/session/focus.mjs：焦点。同时只有一份；归档的也能指回来，指回来就是接着用它。
import { nameOf, sessionById } from "../../../core/mechanisms/executors/session.mjs";
import { memoReminder } from "../../../lib/memo.mjs";
import { ROOT, fail, transact } from "../../session.mjs";
import { ID } from "./id.mjs";

export default function focus({ flags, head }) {
  const id = ID.test(head) ? head : String(flags.session).trim();
  if (!id) fail("要指定哪一份档案：deed session S02（不带号就是档案库概览）");
  const { doc } = transact(flags, () => ({ k: "focus", s: null, id }));
  const home = sessionById(doc, id);
  const name = nameOf(home);
  console.log("焦点 · " + home.id + (name === home.id ? "" : " · " + name));
  if (!home.name) console.log('  这个名字还没定：deed session --name "一句话的档案名"（定名之后目录名也跟着改）');
  const memo = memoReminder(ROOT);
  if (memo) console.log("  " + memo);
}
