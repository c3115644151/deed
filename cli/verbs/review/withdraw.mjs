// cli/verbs/review/withdraw.mjs：撤回一份还没被回答的清单——这一段回到执行态。
import { transact } from "../../session.mjs";

export default function withdraw(plan, ctx) {
  transact(ctx.flags, () => ({
    k: "review.withdraw",
    s: ctx.session.id,
    segment: plan.segment,
    brief: plan.brief,
    why: plan.why,
    by: "agent",
  }));
  console.log("撤回清单 · " + plan.segment + " · " + plan.brief);
  console.log("  " + plan.why);
  console.log("  这一段回到执行态：可以继续交付；改完再 deed review --segment " + plan.segment + " 出下一份清单");
}
