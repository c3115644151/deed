// cli/review/period-answer.mjs
// 期审的结论落在哪份清单上：清单发过没有、撤没撤、还在不在、是不是出在最后一次
// 段变动之前。四件都过了，才轮到结论本身立不立得住（period.mjs）。
//
// 纯的：不读盘、不写盘、不印话。清单在不在由调用者传进来的 probe 回答。

import { lastPeriodBrief, stalePeriod } from "../../core/policy/period.mjs";
import { periodVerdict } from "./period.mjs";
import { decided, refuse } from "./refusal.mjs";

export const periodAnswerPlan = ({ flags, session, probe, findings, rework }) =>
  decided(() => {
    const handed = lastPeriodBrief(session);
    if (!handed) refuse("这一期还没有期审清单：先 deed review --all 出一份");
    if (handed.withdrawnAt !== undefined)
      refuse("那份期审清单已经撤回（" + handed.brief + "）：另出一份再落结论");
    if (!probe.exists(handed.brief))
      refuse("期审清单不在了（" + handed.brief + "）：先 deed review --all 另出一份");
    if (stalePeriod(session))
      refuse("这份期审清单出在最后一次段变动之前：它答的不是这一期现在的事，deed review --all 另出一份");
    const shape = periodVerdict({
      verdict: flags.verdict,
      why: flags.why,
      findings,
      rework,
      segments: session.segments,
    });
    if (shape.refusal) refuse(shape.refusal);
    return {
      mode: flags.verdict === "pass" ? "period-pass" : "period-fail",
      verdict: flags.verdict,
      session: session.id,
      brief: handed.brief,
      briefDigest: handed.briefDigest,
      findings: shape.findings,
      rework: shape.rework,
      why: flags.why,
      scratch: handed.brief,
      extra: flags.verdict === "fail" ? { rework: shape.rework, why: flags.why } : {},
    };
  });
