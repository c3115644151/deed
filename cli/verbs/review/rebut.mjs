// cli/verbs/review/rebut.mjs：解释。只记一句，不改判定，也不重画清单（下一份清单自己会把它印出来）。
import { nextLine } from "../../command.mjs";
import { transact } from "../../session.mjs";

export default function rebut(plan, ctx) {
  const after = transact(ctx.flags, () => ({
    k: "review.rebut",
    s: ctx.session.id,
    segment: plan.segment,
    on: plan.on,
    rebut: plan.rebut,
    why: plan.why,
    by: "agent",
  })).doc;
  console.log("解释 · " + plan.segment + " · " + plan.on + " · " + plan.rebut);
  console.log("  它不改那条判定：判与答都在账本上，谁读谁判断");
  nextLine(after);
}
