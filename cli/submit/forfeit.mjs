// cli/submit/forfeit.mjs
// 一条活在清单上往回走：放弃、改到下一段、从下一段拿回来。这份文件只回答这一个问题。
//
// 纯的：段与账本都在 ctx 上，不读盘。
import { takingSegment } from "../../core/policy/segment.mjs";
import { refuse } from "./refusal.mjs";

export const retreat = (ctx, item, task) => {
  const { one, by } = ctx;
  if (item.box === "~") {
    if (task.status === "dropped") return true;
    if (!item.why) refuse(item.id + " 要放弃，但没有写一行 理由：——放弃是账本里的一件事实，得说清为什么");
    ctx.specs.push({ k: "task.drop", s: one.id, id: item.id, why: item.why });
    return true;
  }
  // 这一段送审之后不再接收交付：没做的条目写一行 改到下一段： 就落到下一段。
  // 这里不能看清单画的那个勾：清单给自己交过的条目画的就是 [x]，按勾判会让
  // 这一行被当成"没变化"静默吞掉——用户写了 改到下一段：，得到的却是一句"没有要落的改动"。
  // 改到下一段只对还没动手的条目成立。
  if (item.carry) {
    if (task.status !== "todo")
      refuse(
        item.id +
          " 已经交过（" +
          task.status +
          "）：交付过的条目不能改到下一段——要重做就在这一段重交，要换说法就新开一条",
      );
    ctx.specs.push({ k: "task.carry", s: one.id, id: item.id });
    return true;
  }
  // 已经改到下一段的条目要拿回来：把它写回"接收交付的那一节"、去掉 改到下一段：，
  // 再写一行 理由：。改到下一段是决定，不是判决——它得有回头路。
  {
    const take = takingSegment(one);
    const home = one.segments.find((seg) => seg.id === task.segment);
    const landed = ctx.bySection.get(item.section) ?? null;
    // 只认"还没被谁审过"的段：拿回一条会让那一段的清单/结论对不上它当时的样子。
    const untouched =
      home &&
      !(one.briefs ?? []).some((brief) => (brief.segment ?? null) === home.id) &&
      !one.reviews.some((review) => review.segment === home.id);
    if (take && task.segment !== take.id && home && home.closedAt === null && untouched && landed === take.id) {
      if (!item.why)
        refuse(item.id + " 要从 " + task.segment + " 拿回 " + take.id + "：写一行 理由：——撤回一条改到下一段得说清为什么");
      ctx.specs.push({ k: "task.uncarry", s: one.id, id: item.id, to: take.id, why: item.why });
      return true;
    }
  }
  // 放弃过的条目能撤回：撤回是一条新事实（task.undo），撤回来它回到未做，
  // 同一批再勾上就是重新交付。没有 理由： 的撤回转不成一条能读的事实。
  if (task.status === "dropped") {
    if (!item.why)
      refuse(item.id + " 已经放弃过：要撤回来接着做，把它写回 - [ ] 并在下面写一条 理由：——撤回一条放弃得说清为什么");
    ctx.specs.push({ k: "task.undo", s: one.id, id: item.id, why: item.why, by });
  }
  return false;
};
