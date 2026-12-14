// cli/verbs/review/sheet.mjs：出一份段清单——清单（审什么）、角色包（怎么审）、结论文件（改哪一份）。
// 账本记的是三份路径，命令落的是 agent 的行（via:"cmd"）。
import { hintOf, planBrief, writeBrief } from "../../../lib/brief.mjs";
import { rel } from "../../../lib/store.mjs";
import { ROOT, transact } from "../../session.mjs";

export default function sheet(plan, ctx) {
  const at = new Date().toISOString();
  const made = planBrief(ROOT, ctx.session, ctx.session.segments.find((one) => one.id === plan.segment), at);
  const nth = ctx.session.briefs.filter((one) => (one.segment ?? null) === plan.segment).length + 1;
  const brief = rel(ROOT, made.file);
  const guide = rel(ROOT, made.guideFile);
  const answer = rel(ROOT, made.answerFile);
  transact(ctx.flags, () => ({
    k: "review.brief",
    s: ctx.session.id,
    segment: plan.segment,
    brief,
    guide,
    answer,
    tasks: made.todo,
    by: "agent",
    via: "cmd",
  }));
  writeBrief(made, brief);
  console.log("审查清单 · " + brief + "（审什么）· " + plan.segment + " 的第 " + nth + " 份");
  console.log("  角色包 · " + guide + "（怎么审）");
  console.log("  结论文件 · " + answer + "（改这一份，然后 deed review --submit）");
  for (const one of hintOf(nth)) console.log("  " + one);
  // 清单已经出门了：下一步是写结论，或者不审直接签收——不要把出清单之前的那句签收再念一遍。
  console.log("  下一步 · 写结论：改上面那份结论文件（结论、逐条的判定），再 deed review --submit");
  console.log("  或者 · 不审也行：审查不挡签收，直接 deed panel 在验收屏签收这一期");
}
