// cli/verbs/task/moves.mjs：撤回、延后、放弃——三条都落一条事件、都要写理由。
import { sessionById } from "../../../core/mechanisms/executors/session.mjs";
import { fail, targetSession, transact } from "../../session.mjs";
import { redraw } from "./shared.mjs";

const KIND = { undo: "task.undo", defer: "task.defer", drop: "task.drop" };
const SAID = { undo: "撤回", defer: "延后", drop: "放弃" };

export default function move({ flags, words, one }, what) {
  const id = String(words[1] ?? "").trim();
  const why = String(flags.why ?? "").trim();
  if (!id) fail("要指定哪一条：deed task " + what + " T3 --why \"为什么\"");
  if (!why) fail("这一条要写一行 理由：--why \"为什么\"");
  const { doc: after } = transact(flags, (doc) => {
    const now = targetSession(doc, flags);
    return { k: KIND[what], s: now.id, id, why };
  });
  redraw(sessionById(after, one.id));
  console.log(SAID[what] + " · " + id + " · " + why);
}