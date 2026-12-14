// cli/session/state/owed.mjs：欠着什么——审查那一行、未结、签收缺什么、这一段有多挤。
import { pressure } from "../../../core/mechanisms/executors/session.mjs";
import { reviewDue } from "../../../core/mechanisms/executors/review.mjs";
import { signBlockers } from "../../../core/policy/sign/blockers.mjs";
import { debt } from "../../../core/policy/sign/debt.mjs";
import { show } from "../look.mjs";

export function owed(doc, open, config) {
  // 审查是流程外的可选机制：出不出清单、有没有结论，都不挡签收。它自己占一行，
  // 不搭在「签收 可行」后面——搭上去读起来像条件，而它从来不是条件。
  const due = reviewDue(doc, config);
  if (due) {
    const judge = due.needs === "verdict";
    console.log(
      "  审查 · " + due.segment + " " + (judge ? "清单已发出，等待结论" : "可以出清单") +
        " · 不挡签收（deed review --segment " + due.segment + (judge ? " --submit" : "") + "）",
    );
    // 结论该写进哪一份只有账本知道：清单发出时记下了那份文件名，这里照抄。
    if (judge && due.answer) console.log("        结论写进 " + due.answer);
  }
  const owed = debt(open);
  if (owed.deferred.length + owed.dropped.length > 0)
    console.log("  未结 · 延后 " + show(owed.deferred) + " · 放弃 " + show(owed.dropped));
  // 签收这一行只在「各段都关上了」时才印：段没关时那一步还轮不到，
  // 印一句「缺少：S01.1 尚未关闭」只是把下一步已经说过的话说第二遍。
  // 段都关上了仍被挡住的（没有目标句、旧账本里的议题），那时才必须说出来。
  const shut = open.segments.length > 0 && open.segments.every((one) => one.closedAt !== null);
  if (!open.closeKind && shut) {
    const blockers = signBlockers(doc, open, config);
    // 签收这一行只说签收：写两件事就没人分得清哪一件是条件。审查在上面自己那一行说。
    console.log("  签收 " + (blockers.length === 0 ? "可行" : "缺少：" + blockers.join("；")));
  }
  const watch = pressure(open);
  if (watch && watch.tasks > 3) console.log("  提示 · 这一段有 " + watch.tasks + " 条，其中 " + watch.undecided + " 条待判定");
}