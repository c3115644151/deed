// cli/verbs/task/done.mjs：交这一条。量范围与记账的形状在 measure.mjs，这里只做顺序与拒绝。
//
// 与 `deed submit` 那条路共用同一批判定：数与期望对不上、期望跑不出写在交付行里的那句话，
// 两边都拒，且拒的是同一句（numbersRefusal / runExpectations 就是那两处，只有一份实现）。
import { taskOf } from "../../../core/facts/task.mjs";
import { sessionById } from "../../../core/mechanisms/executors/session.mjs";
import { numbersRefusal } from "../../submit-body.mjs";
import { observeRun } from "../../submit/observed.mjs";
import { runExpectations, runFileChecks, sayRun } from "../../submit/run.mjs";
import { runGate } from "../../submit/gate.mjs";
import { ROOT, fail } from "../../session.mjs";
import { measure, runField } from "./measure.mjs";
import { record } from "./record.mjs";
import { redraw, refuseUnlessTodo, said } from "./shared.mjs";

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

// 交付行里写下的数与期望，拿这一刻跑出来的东西核一遍：与 submit 那条路是同一批判定。
const verify = ({ id, claim, target, observed }) => {
  const bad = numbersRefusal({ id, claim }, observed);
  if (bad) fail(bad);
  return { expects: runExpectations({ id, claim }), checked: runFileChecks({ id, criteria: target.criteria }) };
};

export default function done({ flags, words, before, one }) {
  const id = String(words[1] ?? "").trim();
  const claim = String(flags.claim ?? "").trim();
  if (!id) fail("要指定哪一条：deed task done T3 --claim \"跑了什么、结果几比几\"");
  if (!claim) fail("交付要写一句 交付：跑了什么、结果几比几（--claim \"…\"）");
  const target = taskOf(one, id);
  refuseUnlessTodo(target);
  const worker = String(flags.worker ?? process.env.DEED_WORKER ?? "").trim() || null;
  claimGuard(target, id, worker);
  const command = flags.run === undefined ? null : String(flags.run);
  const expectExit = exitOf(flags);
  const { earlierRun, observed } = observeRun({ root: ROOT, past: before.events ?? [], command, expectExit });
  runGate(observed, expectExit);
  const { expects, checked } = verify({ id, claim, target, observed });
  const { shot, range, raw, changed, preDirty } = measure({ before, one, target, id });
  const reused = Boolean(observed && earlierRun && observed.at === earlierRun.at);
  const after = record({ flags, id, claim, worker, run: runField(observed, reused), expects, checked, shot, range, changed, preDirty });
  redraw(sessionById(after, one.id));
  console.log("交付 · " + id + " · " + said(id, raw, changed));
  sayRun(observed, { reused });
}