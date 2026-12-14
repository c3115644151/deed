// cli/verbs/review/log.mjs：结论记账。pass／fail／skip 的字段差别只在 results 与 why，落的仍是同一条 review.log。
import { removeScratch } from "../../../lib/brief.mjs";
import { transact } from "../../session.mjs";
import { printVerdict } from "../../review/report.mjs";
import redraw from "./redraw.mjs";

export default function log(plan, ctx) {
  const logged = {
    k: "review.log",
    s: ctx.session.id,
    segment: plan.segment,
    // 写结论文件的人与把结论记进账本的人可以不是同一个：--as 记的是后者。
    // 账本上这一格从此分得出「审查者写了什么」与「谁把它记下的」。
    by: String(ctx.flags.as ?? "agent").trim() || "agent",
    verdict: plan.verdict,
    brief: plan.brief,
  };
  // 跳过不要求逐条判定：没有判定就不写 results（它不是一张空卷子，是一次「不判」）。
  if (plan.verdict !== "skip") logged.results = plan.results;
  if (plan.why) logged.why = plan.why;
  if (plan.findings.length > 0) logged.findings = plan.findings;
  // 上一份不合格点名的条目里被放弃的那些：没有交付可结清，但这件事要进账本。
  if (plan.gaveUp.length > 0)
    logged.gaveUp = plan.gaveUp.map((one) => ({ id: one.id, why: one.deferredWhy ?? null }));
  const after = transact(ctx.flags, () => logged).doc;
  removeScratch(plan.scratch);
  if (plan.verdict === "pass" || plan.verdict === "fail") redraw(after, ctx.session.id);
  printVerdict(plan, after);
}
