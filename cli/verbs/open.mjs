// open: 开一份新档案，并把焦点移过去。
//
// 档案是显式对象：编号由账本给（S01、S02…），开出来就聚焦到它；此后每一条写动作都落在
// 焦点那一份上。目录名先只有编号，定名之后跟着改（deed session --name "…"）。
// 带着 --goal 开：目标和开档是同一条链上的两句话，分两次问只是多一步。两笔各自成行——
// 开档要先把这一份写进账本，目标句才有一个能指过去的名字。
import { nextSessionId } from "../../core/facts/session.mjs";
import { sessionById } from "../../core/mechanisms/executors/session.mjs";
import { ensureNotes, ensureSessionDirs } from "../../lib/session-dir.mjs";
import { rel } from "../../lib/store.mjs";
import { printNotices } from "../../lib/notices.mjs";
import { memoReminder } from "../../lib/memo.mjs";
import { ROOT, parse, guard, transact, load, fail } from "../session.mjs";

export default function open(argv) {
  const { flags } = parse(argv, "open");
  const text = String(flags.goal ?? "").trim();
  guard(() => {
    const { doc: before } = load();
    const wanted = flags.phase === undefined ? null : String(flags.phase);
    let phase = null;
    if (before.roadmap) {
      const active = before.roadmap.active;
      phase = active ?? wanted;
      if (!phase)
        fail("整体计划没有进行中的计划段：先 deed phase add P1 --title \"…\"，再用 deed open --phase P1");
      if (wanted && active && wanted !== active)
        fail("计划段 " + active + " 还在进行：先把它下面的期签收或搁下");
    } else if (wanted) {
      fail("这个工作区还没有整体计划：先 deed roadmap --goal \"…\"");
    }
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
    if (text) {
      const { doc: aimed } = transact(flags, () => ({ k: "goal.set", s: id, text, by: "agent" }));
      console.log("  目标 · " + text + " · 下一步 deed task add \"标题\" --criteria '期望：…' 写第一条（改清单再 deed submit 也成立；原文由钩子记录）");
      // 开了新档案就是「开档」这一刻，哪怕这条命令也把目标写了：名字该在这里提一次。
      printNotices(ROOT, sessionById(aimed, id), "open");
      return;
    }
    console.log("  焦点已移到这份档案。deed goal \"…\" 定目标，再用 deed task add 写第一条（原文由钩子记录）");
    printNotices(ROOT, home, "open");
  });
}
