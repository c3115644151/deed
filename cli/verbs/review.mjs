// cli/verbs/review.mjs
// 这个 verb 只做外壳：读盘、记账、印话，按 plan.mode 一步步执行。
// 「这一次该做什么、立不立得住」全在 cli/review/：route 分路，其余每个文件问一个问题。
//
// 对外行为：「--due 的一行 JSON、--skip 的封存、结论怎么落、账本事件形状」都在这里执行；
// 出两份清单（段审与期审）都走这里：两个 *-sheet.mjs 问同一张闸表，命令行与面板同一个答案。

import fs from "node:fs";

import path from "node:path";


import { hintOf, noticeOf, planBrief, planWhole, removeScratch, writeBrief } from "../../lib/brief.mjs";
import { rel } from "../../lib/store.mjs";

import { draft as planDraft } from "../plan.mjs";

import { nextLine } from "../command.mjs";

import { reviewPlan } from "../review/route.mjs";

import { ROOT, parse, load, split, list, transact, targetSession, fail, guard } from "../session.mjs";


// 结论一落，这一段的样子就变了：清单是账本画出来的，文件里还勾着的那几条会让
// 下一个读的人以为它们还交着。落完结论就重画一遍。
const redraw = (after, id) => {
  const file = path.join(ROOT, ".deed", "plan.md");
  if (!fs.existsSync(file)) return;
  fs.writeFileSync(file, planDraft(after.sessions.find((one) => one.id === id)) + "\n", "utf8");
};

// 每种 plan.mode 一个执行处。判断不在这些函数里：它们只做"读盘 / 记账 / 印话"。
// 出清单要规划文件名再写盘：repo 根与命令面别的动词是同一个（cli/session/base 的 ROOT）。
const RUN = {
  // 解释：只记一句，不改判定，也不重画清单（下一份清单自己会把它印出来）。
  rebut: (plan, ctx) => {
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
  },
  // 出一份段清单：与面板上按那一下是同一套（lib/brief 规划与写盘，账本记
  // review.brief 的 by/via 由通道决定）。命令行这一路 via:"cmd"。
  "segment-sheet": (plan, ctx) => {
    const at = new Date().toISOString();
    const made = planBrief(ROOT, ctx.session, ctx.session.segments.find((one) => one.id === plan.segment), at);
    const nth = ctx.session.briefs.filter((one) => (one.segment ?? null) === plan.segment).length + 1;
    const brief = rel(ROOT, made.file);
    const guide = rel(ROOT, made.guideFile);
    const after = transact(ctx.flags, () => ({
      k: "review.brief",
      s: ctx.session.id,
      segment: plan.segment,
      brief,
      guide,
      tasks: made.todo,
      by: "agent",
      via: "cmd",
    })).doc;
    writeBrief(made, brief);
    console.log("审查清单 · " + brief + "（审什么）· " + plan.segment + " 的第 " + nth + " 份");
    console.log("  角色包 · " + guide + "（怎么审）· 两份一起交给审查者");
    for (const one of hintOf(nth)) console.log("  " + one);
    console.log("  这一段从此冻住：还没交付的条目要等下一段（" + plan.segment + " 的清单已发出去）");
    nextLine(after);
  },
  // 出一份期审清单：与面板上按「开始期审」是同一套（lib/brief 的 planWhole 与写盘）。
  // 命令行这一路 by:"agent" via:"cmd"——第 43 版起期审也不再等人点头。
  "period-sheet": (plan, ctx) => {
    const at = new Date().toISOString();
    const made = planWhole(ROOT, ctx.session, at);
    const brief = rel(ROOT, made.file);
    const guide = rel(ROOT, made.guideFile);
    const after = transact(ctx.flags, () => ({
      k: "review.brief",
      s: ctx.session.id,
      scope: "session",
      goal: ctx.session.goal?.text ?? "这一期没有写下目的",
      brief,
      guide,
      by: "agent",
      via: "cmd",
    })).doc;
    writeBrief(made, brief);
    const nth = ctx.session.briefs.filter((one) => (one.scope ?? "segment") === "session").length + 1;
    console.log("期审清单 · " + brief + "（审什么）· " + ctx.session.id + " 的第 " + nth + " 份");
    console.log("  角色包 · " + guide + "（怎么审）· 两份一起交给审查者");
    nextLine(after);
  },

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
