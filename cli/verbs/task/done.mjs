// cli/verbs/task/done.mjs：交这一条。量范围与记账的形状在 measure.mjs，这里只做顺序与拒绝。
import { taskOf } from "../../../core/facts/task.mjs";
import { sessionById } from "../../../core/mechanisms/executors/session.mjs";
import { observeRun } from "../../submit/observed.mjs";
import { runFileChecks, sayRun } from "../../submit/run.mjs";
import { runGate } from "../../submit/gate.mjs";
import { ROOT, fail } from "../../session.mjs";
import { measure, record, runField } from "./measure.mjs";
import { redraw, said } from "./shared.mjs";

// 被领走的活不能替人交：拒绝里给出他能照抄的那条命令（DESIGN §22 第四条）。
const claimGuard = (task, id, worker) => {
  if (!task.claim || !worker || task.claim.worker === worker) return;
  fail("条目 " + id + " 由 " + task.claim.worker + " 领走：交付要由他来做（deed deliver " + id + " --worker " + task.claim.worker + " --claim \"…\"）");
};

const exitOf = (flags) => {
  const want = flags["expect-exit"] === undefined ? 0 : Number(flags["expect-exit"]);
  if (!Number.isInteger(want) || want < 0 || want > 255) fail("--expect-exit 要写成 0–255 的整数");
  return want;
};

export default function done({ flags, words, before, one }) {
  const id = String(words[1] ?? "").trim();
  const claim = String(flags.claim ?? "").trim();
  if (!id) fail("要指定哪一条：deed task done T3 --claim \"跑了什么、结果几比几\"");
  if (!claim) fail("交付要写一句 交付：跑了什么、结果几比几（--claim \"…\"）");
  const target = taskOf(one, id);
  const worker = String(flags.worker ?? process.env.DEED_WORKER ?? "").trim() || null;
  claimGuard(target, id, worker);
  const checked = runFileChecks({ id, criteria: target.criteria });
  const command = flags.run === undefined ? null : String(flags.run);
  const expectExit = exitOf(flags);
  const { observed } = observeRun({ root: ROOT, past: before.events ?? [], command, expectExit });
  runGate(observed, expectExit);
  const { shot, range, changed, everyElsewhere } = measure({ before, one, target, id });
  const after = record({ flags, id, claim, worker, run: runField(observed), checked, shot, range, changed });
  redraw(sessionById(after, one.id));
  console.log("交付 · " + id + " · " + said(id, changed, everyElsewhere));
  sayRun(observed, { reused: false });
}