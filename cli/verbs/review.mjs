// cli/verbs/review.mjs
// 这个 verb 只做外壳：读盘、记账、印话，按 plan.mode 一步步执行。
// 「这一次该做什么、立不立得住」全在 cli/review/：route 分路，其余每个文件问一个问题。
//
// 对外行为与从前一样：--due 的一行 JSON、--panel 的拒绝、--skip 的封存、
// 两份清单的路径与下一步话术、账本事件形状，都没有动。

import fs from "node:fs";
import path from "node:path";
import { nextAction } from "../../core/policy/step.mjs";
import { rel } from "../../lib/store.mjs";
import { planBrief, planWhole, removeScratch, writeBrief } from "../brief.mjs";
import { draft as planDraft } from "../plan.mjs";
import { reviewPlan } from "../review/route.mjs";
import { ROOT, stamp, parse, load, split, list, transact, targetSession, fail, guard } from "../session.mjs";

// 下一步只有一处：落完账之后问 core，再照原样印三行。
const sayNext = (after) => {
  const step = nextAction(after, after.config);
  console.log("  下一步 · " + step.who + " · " + step.what + "：" + step.text);
  console.log("  " + step.command);
};

// 上一份清单出过之后这一段又动过 / 改过丢了：只在重出一份之前提一句。
const NOTICE = {
  stale: (plan) => ["上一份清单(" + plan.previous + ")写的那几条在它出门之后又动过：另出一份"],
  missing: (plan) => [
    "上一份清单(" + plan.previous + " 与角色包)改过或丢了：另出一份，旧的那条账本记录留着（它回答不了这一段现在的事）",
  ],
  none: () => [],
};

// 第三份起提一句：同一段反复出清单，通常是上一份没看清哪里不够，而不是这一段真的又变了。
// 只提示不拦——拦下来会让人去编理由，而不是去读上一份。
const HINT = {
  true: (nth) => ["  提示 · 这一段已经出过 " + (nth - 1) + " 份清单：先看上一份的审查者点了哪几条，别从头再写一份"],
  false: () => [],
};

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
    sayNext(after);
  },

  // 手上那份期审清单还在：把路径再报一遍，不另写一份。
  "period-reuse": (plan) => {
    console.log("期审清单 · " + plan.brief + "（已经出过，等结论落盘）");
    console.log("  结论用 deed review --all --verdict pass|fail");
  },

  // 期审清单：两份一起交出去，账本记下它们在哪。
  "period-sheet": (plan, ctx) => {
    const made = planWhole(ROOT, ctx.session, stamp());
    const brief = rel(ROOT, made.file);
    const guide = rel(ROOT, made.guideFile);
    transact(
      ctx.flags,
      () => ({
        k: "review.brief",
        s: ctx.session.id,
        scope: "session",
        goal: ctx.session.goal?.text ?? "这一期没有写下目的",
        by: "agent",
        ...plan.extra,
        brief,
        guide,
      }),
      () => writeBrief(made, brief),
    );
    const nth = ctx.session.briefs.filter((b) => b.scope === "session").length + 1;
    console.log("期审清单 · " + brief + "（审什么）· " + ctx.session.id + " 的第 " + nth + " 份");
    console.log("  角色包 · " + guide + "（怎么审）· 两份一起交给期审的人");
    console.log("  结论用 deed review --all --verdict pass|fail");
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
      briefDigest: plan.briefDigest,
      findings: plan.findings,
      ...plan.extra,
    })).doc;
    removeScratch(plan.scratch);
    console.log("期审通过 · " + ctx.session.id + " · 这一期做成的样子成立，下一步是签收");
    for (const one of plan.findings) console.log("  发现 · " + one);
    sayNext(after);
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
      briefDigest: plan.briefDigest,
      findings: plan.findings,
      ...plan.extra,
    }));
    removeScratch(plan.scratch);
    console.log("期审不合格 · " + ctx.session.id + " · 退回 " + plan.rework.join("、") + " · " + plan.why);
    for (const one of plan.findings) console.log("  发现 · " + one);
    console.log("  被点名的段重新打开：那一段的条目保持交付，重判的是那一段");
  },

  // 段清单还在等结论：再要一次只是把路径再报一遍。
  "segment-reuse": (plan) => {
    console.log("审查清单 · " + plan.brief + "（这一段已经出过，等结论落盘）");
    console.log("  结论用 deed review --segment " + plan.segment + " --verdict pass|fail");
  },

  // 这一段按审查设置不用审：没有卷子，也没有人等着回答。
  "segment-no-review": (plan) => {
    console.log("审查设置说这一段不用审（改动都落在免审路径）：不出清单与角色包，账本也不记一条等人回答的清单");
    console.log("  关闭这一段：deed review --segment " + plan.segment + ' --skip --why "凭什么不审"');
  },

  "segment-sheet": (plan, ctx) => {
    for (const line of NOTICE[plan.notice](plan)) console.log(line);
    const made = planBrief(ROOT, ctx.session, plan.seg, stamp());
    const brief = rel(ROOT, made.file);
    const guide = rel(ROOT, made.guideFile);
    transact(
      ctx.flags,
      () => ({
        k: "review.brief",
        s: ctx.session.id,
        segment: plan.segment,
        brief,
        guide,
        tasks: made.todo,
        by: "agent",
        ...plan.extra,
      }),
      () => writeBrief(made, brief),
    );
    const nth = ctx.session.briefs.filter((b) => (b.segment ?? null) === plan.segment).length + 1;
    console.log("审查清单 · " + brief + "（审什么）· " + plan.segment + " 的第 " + nth + " 份");
    for (const line of HINT[String(nth >= 3)](nth)) console.log(line);
    console.log("  角色包 · " + guide + "（怎么审）· 两份一起交给审查者");
    console.log("  结论用 deed review --segment " + plan.segment + " --verdict pass|fail");
  },

  // 撤回一份还没被回答的清单：这一段回到执行态。
  withdraw: (plan, ctx) => {
    transact(ctx.flags, () => ({
      k: "review.withdraw",
      s: ctx.session.id,
      segment: plan.segment,
      brief: plan.brief,
      briefDigest: plan.briefDigest,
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
      briefDigest: plan.briefDigest,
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
    sayNext(after);
  },

  "segment-fail": (plan, ctx) => {
    const after = transact(ctx.flags, () => ({
      k: "review.log",
      s: ctx.session.id,
      segment: plan.segment,
      by: "agent",
      verdict: plan.verdict,
      brief: plan.brief,
      briefDigest: plan.briefDigest,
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
