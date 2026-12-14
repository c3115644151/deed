// cli/verbs/open/create.mjs：把这一份写进账本，建目录，报出编号与位置。
// 带目标句的那一支不再自己写第二笔：它交给 goal.mjs（两笔各自成行，顺序也就是那里的顺序）。
import { nextSessionId } from "../../../core/facts/session.mjs";
import { sessionById } from "../../../core/mechanisms/executors/session.mjs";
import { ensureNotes, ensureSessionDirs } from "../../../lib/session-dir.mjs";
import { rel } from "../../../lib/store.mjs";
import { printNotices } from "../../../lib/notices.mjs";
import { memoReminder } from "../../../lib/memo.mjs";
import { ROOT, transact } from "../../session.mjs";
import goal from "./goal.mjs";

export default function create({ flags, phase, before, text }) {
  const id = nextSessionId(before);
  const { doc } = transact(flags, () => ({
    k: "session.open",
    s: null,
    id,
    ...(phase ? { phase } : {}),
    ...(process.env.DEED_OWNER ? { own: process.env.DEED_OWNER } : {}),
  }));
  const home = sessionById(doc, id);
  const dir = ensureSessionDirs(ROOT, home);
  if (text) ensureNotes(ROOT, home);
  console.log("档案 · " + id + (phase ? " · 计划段 " + phase : "") + " · " + rel(ROOT, dir));
  // 备忘只在开新档案这一刻提一次（D69）：别的时候不出声。
  const memo = memoReminder(ROOT);
  if (memo) console.log("  " + memo);
  if (text) return goal({ flags, id, text });
  console.log("  焦点已移到这份档案。deed goal \"…\" 定目标，再用 deed task add 写第一条（原文由钩子记录）");
  printNotices(ROOT, home, "open");
}
