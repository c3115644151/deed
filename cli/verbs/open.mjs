// open: 开一份新档案，并把焦点移过去。
//
// 档案是显式对象：编号由账本给（S01、S02…），开出来就聚焦到它；此后每一条写动作都落在
// 焦点那一份上。目录名先只有编号，定名之后跟着改（deed name "…"）。
// 带着 --goal 开：目标和开档是同一条链上的两句话，分两次问只是多一步。两笔各自成行——
// 开档要先把这一份写进账本，目标句才有一个能指过去的名字。
import { nextSessionId } from "../../core/facts/session.mjs";
import { sessionById } from "../../core/mechanisms/executors/session.mjs";
import { ensureNotes, ensureSessionDirs } from "../../lib/session-dir.mjs";
import { rel } from "../../lib/store.mjs";
import { printNotices } from "../../lib/notices.mjs";
import { memoReminder } from "../../lib/memo.mjs";
import { ROOT, parse, guard, transact, load } from "../session.mjs";

export default function open(argv) {
  const { flags } = parse(argv, "open");
  const text = String(flags.goal ?? "").trim();
  guard(() => {
    const { doc: before } = load();
    const id = nextSessionId(before);
    const { doc } = transact(flags, () => ({ k: "session.open", s: null, id }));
    const home = sessionById(doc, id);
    const dir = ensureSessionDirs(ROOT, home);
    if (text) ensureNotes(ROOT, home);
    console.log("档案 · " + id + " · " + rel(ROOT, dir));
    // 备忘只在开新档案这一刻提一次（D69）：别的时候不出声。
    const memo = memoReminder(ROOT);
    if (memo) console.log("  " + memo);
    if (text) {
      const { doc: aimed } = transact(flags, () => ({ k: "goal.set", s: id, text, by: "agent" }));
      console.log("  目标 · " + text + " · 下一步运行 deed plan 生成清单（原文由钩子记录）");
      printNotices(ROOT, sessionById(aimed, id), "goal");
      return;
    }
    console.log("  焦点已移到这份档案。deed goal \"…\" 定目标，deed plan 生成清单（原文由钩子记录）");
    printNotices(ROOT, home, "open");
  });
}
