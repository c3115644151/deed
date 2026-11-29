// cli/verbs/review.mjs
// 这个 verb 只做外壳：读盘、记账、印话，按 plan.mode 一步步执行。
// 「这一次该做什么、立不立得住」全在 cli/review/：route 分路，其余每个文件问一个问题。
//
// 对外行为与从前一样：--due 的一行 JSON、--skip 的封存、
// 两份清单的路径与下一步话术、账本事件形状，都没有动。

import fs from "node:fs";

import path from "node:path";


import { rel } from "../../lib/store.mjs";

import { hintOf, noticeOf, planBrief, planWhole, removeScratch, writeBrief } from "../../lib/brief.mjs";

import { draft as planDraft } from "../plan.mjs";

import { nextLine } from "../command.mjs";

import { reviewPlan } from "../review/route.mjs";

import { ROOT, stamp, parse, load, split, list, transact, targetSession, fail, guard } from "../session.mjs";


// 结论一落，这一段的样子就变了：清单是账本画出来的，文件里还勾着的那几条会让
// 下一个读的人以为它们还交着。落完结论就重画一遍。
const redraw = (after, id) => {
  const file = path.join(ROOT, ".deed", "plan.md");
  if (!fs.existsSync(file)) return;
  fs.writeFileSync(file, planDraft(after.sessions.find((one) => one.id === id)) + "\n", "utf8");
};

// 每种 plan.mode 一个执行处。判断不在这些函数里：它们只做"读盘 / 记账 / 印话"。
const RUN = {
  // 宿主插件问这一句：只读，一行 JSON。没有活时印 {"kind":null}。
  due: (plan) => {
    console.log(JSON.stringify(plan.answer));
  },

  // 免审段封存：账本上留字说清凭什么不用审，然后指向下一步。
  seal: (plan, ctx) => {
    const after = transact(ctx.flags, () => ({
      k: "segment.seal",
      s: ctx.session.id,
      segment: plan.segment,
      why: plan.why,
      by: "agent",
    })).doc;
    console.log("封存 · " + plan.segment + " · " + plan.why);
    nextLine(after);
  },

  "period-pass": (plan, ctx) => {
    const after = transact(ctx.flags, () => ({
      k: "review.log",
      s: ctx.session.id,
      scope: "session",
      goal: ctx.session.goal?.text ?? null,
      by: "agent",
      verdict: plan.verdict,
      brief: plan.brief,
      findings: plan.findings,
      ...plan.extra,
    })).doc;
    removeScratch(plan.scratch);
    console.log("期审通过 · " + ctx.session.id + " · 这一期做成的样子成立，下一步是签收");
    for (const one of plan.findings) console.log("  发现 · " + one);
    nextLine(after);
  },

  "period-fail": (plan, ctx) => {
    transact(ctx.flags, () => ({
      k: "review.log",
      s: ctx.session.id,
      scope: "session",
      goal: ctx.session.goal?.text ?? null,
      by: "agent",
      verdict: plan.verdict,
      brief: plan.brief,
      findings: plan.findings,
      ...plan.extra,
    }));
    removeScratch(plan.scratch);
    console.log("期审不合格 · " + ctx.session.id + " · 退回 " + plan.rework.join("、") + " · " + plan.why);
    for (const one of plan.findings) console.log("  发现 · " + one);
    console.log("  被点名的段重新打开：那一段的条目保持交付，重判的是那一段");
  },

  // 撤回一份还没被回答的清单：这一段回到执行态。
  withdraw: (plan, ctx) => {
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
  },

  "segment-pass": (plan, ctx) => {
    const logged = {
      k: "review.log",
      s: ctx.session.id,
      segment: plan.segment,
      by: "agent",
      verdict: plan.verdict,
      brief: plan.brief,
      results: plan.results,
      findings: plan.findings,
      ...plan.extra,
    };
    // 上一份不合格点名的条目里被放弃的那些：没有交付可结清，但这件事要进账本。
    if (plan.gaveUp.length > 0)
      logged.gaveUp = plan.gaveUp.map((one) => ({ id: one.id, why: one.deferredWhy ?? null }));
    const after = transact(ctx.flags, () => logged).doc;
    removeScratch(plan.scratch);
    redraw(after, ctx.session.id);
    console.log("审查通过 · " + plan.segment + " · 交回给你判（段还开着，判决之后才关闭）");
    console.log("  清单 " + plan.brief);
    for (const one of plan.gaveUp)
      console.log(
        "  被点名但已放弃 · " + one.id + " · " + (one.deferredWhy ?? "没写理由") +
          "（这条不合格没有交付可结清，结论落在它被放弃这件事上）",
      );
    for (const one of plan.findings) console.log("  发现 · " + one);
    nextLine(after);
  },

  "segment-fail": (plan, ctx) => {
    const after = transact(ctx.flags, () => ({
      k: "review.log",
      s: ctx.session.id,
      segment: plan.segment,
      by: "agent",
      verdict: plan.verdict,
      brief: plan.brief,
      results: plan.results,
      findings: plan.findings,
      ...plan.extra,
    })).doc;
    removeScratch(plan.scratch);
    redraw(after, ctx.session.id);
    console.log("审查不合格 · " + plan.segment + " · 退回 " + plan.rework.join("、") + " · " + plan.why);
    console.log("  清单 " + plan.brief);
    for (const one of plan.findings) console.log("  发现 · " + one);
    console.log("  被点名的条目回到未做；补完再交，deed review --segment " + plan.segment + " 另出清单再审");
  },
};

export default function review(argv) {
  const { flags } = parse(argv, "review");
  guard(() => {
    const { doc } = load();
    const one = targetSession(doc, flags);
    // 判定模块只问"在不在"：读盘这一步仍是外壳的。
    const probe = { exists: (file) => fs.existsSync(path.resolve(ROOT, file)) };
    // 开关读成表是外壳的事：判定只收"哪几条发现、要退回哪几条"。
    const plan = reviewPlan({
      flags,
      doc,
      session: one,
      probe,
      findings: list(flags.finding),
      rework: split(flags.rework).filter(Boolean),
      result: list(flags.result),
    });
    if (plan.refusal) return fail(plan.refusal);
    return RUN[plan.mode](plan, { flags, session: one });
  });
}
