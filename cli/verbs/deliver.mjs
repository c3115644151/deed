import { parse, guard, load, targetSession, fail } from "../session.mjs";
import { runFileChecks } from "../submit/run.mjs";
import own from "./deliver/own.mjs";
import ran from "./deliver/ran.mjs";
import area from "./deliver/area.mjs";
import land from "./deliver/land.mjs";

// deliver: worker 交自己领的那一条。与 submit 分开，是因为 submit 读的是整份清单；
// 多个 worker 同时改同一份 tasks.md 会互相踩。deliver 只写自己那条 task.done。
//
// 一个动作一个模块（cli/verbs/deliver/*.mjs），这个文件只按顺序问四件事：这一条让不让他交（own）、
// --run 与期望怎么走（ran）、这次到底动了哪些字节（area）、账本上记什么印什么（land）。
export default function deliver(argv) {
  const { flags, words } = parse(argv, "deliver");
  const id = String(words[0] ?? "").trim();
  guard(() => {
    if (!id) fail("要指定交哪一条：deed deliver T1 --claim \"跑了什么、结果几比几\"");
    if (!flags.claim) fail("交付要写一句 交付：跑了什么、结果几比几（--claim \"…\"）");
    const before = load();
    const one = targetSession(before.doc, flags);
    const { task, worker } = own({ id, flags, one });
    // 标准里指着文件的那些（看：<路径> 里写着「…」）：交付前当场核一遍。
    const checked = runFileChecks({ id, criteria: task.criteria });
    const { observed, earlierRun } = ran({ flags, past: before.events });
    const { snap, range, changed } = area({ one, id, task, worker, before });
    land({ flags, id, worker, snap, range, changed, checked, observed, earlierRun });
  });
}
