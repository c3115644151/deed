// cli/verbs/task/edits.mjs：改标准、改标题——为什么要改必须写，因为标准是别人判你的依据。
import { sessionById } from "../../../core/mechanisms/executors/session.mjs";
import { fail, targetSession, transact } from "../../session.mjs";
import { redraw } from "./shared.mjs";

const KIND = { criteria: "task.criteria", title: "task.title" };
const SAID = { criteria: "标准", title: "标题" };

export default function edit({ flags, words, one }, what) {
  const id = String(words[1] ?? "").trim();
  const why = String(flags.why ?? "").trim();
  if (!id) fail("要指定哪一条：deed task " + what + " T3 --" + what + " \"…\" --why \"为什么改\"");
  if (!why) fail("改一条已经写下的东西要写理由：--why \"为什么改\"");
  const text = String(flags[what] ?? "").trim();
  if (!text) fail("--" + what + " 后面要写新的那一句");
  const { doc: after } = transact(flags, (doc) => {
    const now = targetSession(doc, flags);
    return { k: KIND[what], s: now.id, id, [what]: text, why };
  });
  redraw(sessionById(after, one.id));
  console.log(SAID[what] + " · " + id + " · " + text);
}