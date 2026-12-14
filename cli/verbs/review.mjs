// cli/verbs/review.mjs
// 这个 verb 只做外壳：读盘、记账、印话，按 plan.mode 一步步执行。
// 「这一次该做什么、立不立得住」全在 cli/review/：route 分路，其余每个文件问一个问题。
//
// 对外行为：「--due 的一行 JSON、结论怎么落、账本事件形状」都在这里执行；
// 出清单走 lib/brief，结论从结论文件读回来再记账——命令面不再解析一串开关。

import fs from "node:fs";

import path from "node:path";


import { hintOf, noticeOf, planBrief, removeScratch, writeBrief } from "../../lib/brief.mjs";
import { rel } from "../../lib/store.mjs";
import { tasksOf } from "../../lib/session-dir.mjs";

import { draft as planDraft } from "../../core/mechanisms/executors/plan.mjs";

import { nextLine } from "../command.mjs";

import { reviewPlan } from "../review/route.mjs";

import { printVerdict } from "../review/report.mjs";

import { ROOT, parse, load, transact, targetSession, fail, guard } from "../session.mjs";


// 结论一落，这一段的样子就变了：清单是账本画出来的，文件里还勾着的那几条会让
// 下一个读的人以为它们还交着。落完结论就重画一遍。
const redraw = (after, id) => {
  const home = after.sessions.find((one) => one.id === id);
  if (!home) return;
  const file = tasksOf(ROOT, home);
  if (!fs.existsSync(file)) return;
  fs.writeFileSync(file, planDraft(home) + "\n", "utf8");
};

// 每种 plan.mode 一个执行处。判断不在这些函数里：它们只做"读盘 / 记账 / 印话"。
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
  // 出一份段清单：清单（审什么）、角色包（怎么审）、结论文件（改哪一份）。
  // 账本记的是三份路径，命令落的是 agent 的行（via:"cmd"）。
  "segment-sheet": (plan, ctx) => {
    const at = new Date().toISOString();
    const made = planBrief(ROOT, ctx.session, ctx.session.segments.find((one) => one.id === plan.segment), at);
    const nth = ctx.session.briefs.filter((one) => (one.segment ?? null) === plan.segment).length + 1;
    const brief = rel(ROOT, made.file);
    const guide = rel(ROOT, made.guideFile);
    const answer = rel(ROOT, made.answerFile);
    const after = transact(ctx.flags, () => ({
      k: "review.brief",
      s: ctx.session.id,
      segment: plan.segment,
      brief,
      guide,
      answer,
      tasks: made.todo,
      by: "agent",
      via: "cmd",
    })).doc;
    writeBrief(made, brief);
    console.log("审查清单 · " + brief + "（审什么）· " + plan.segment + " 的第 " + nth + " 份");
    console.log("  角色包 · " + guide + "（怎么审）");
    console.log("  结论文件 · " + answer + "（改这一份，然后 deed review --submit）");
    for (const one of hintOf(nth)) console.log("  " + one);
    // 清单已经出门了：下一步是写结论，或者不审直接签收——不要把出清单之前的那句签收再念一遍。
    console.log("  下一步 · 写结论：改上面那份结论文件（结论、逐条的判定），再 deed review --submit");
    console.log("  或者 · 不审也行：审查不挡签收，直接 deed panel 在验收屏签收这一期");
    void after;
  },

  // 宿主插件问这一句：只读，一行 JSON。没有活时印 {"kind":null}。
  due: (plan) => {
    console.log(JSON.stringify(plan.answer));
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

  // 结论记账：pass／fail／skip 的字段差别只在 results 与 why，落的仍是同一条 review.log。
  "segment-log": (plan, ctx) => {
    const logged = {
      k: "review.log",
      s: ctx.session.id,
      segment: plan.segment,
      // 写结论文件的人与把结论记进账本的人可以不是同一个：--as 记的是后者。
      // 账本上这一格从此分得出「审查者写了什么」与「谁把它记下的」。
      by: ctx.by,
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
    if (plan.verdict === "pass") redraw(after, ctx.session.id);
    if (plan.verdict === "fail") redraw(after, ctx.session.id);
    printVerdict(plan, after);
  },
};

export default function review(argv) {
  const { flags } = parse(argv, "review");
  guard(() => {
    const { doc } = load();
    // 一次给几段：`--segment S01.1,S02.1` 或写两遍 --segment。只对「出清单」成立——
    // 结论、撤回、解释都只针对一份，给多份就是没说清是哪一份。
    const wantedList = [...new Set([flags.segment ?? ""].flat().flatMap((one) => String(one).split(",")).map((one) => one.trim()).filter(Boolean))];
    if (wantedList.length > 1 && (flags.submit || flags.withdraw || flags.due || flags.rebut))
      fail("--segment 一次给多段只对出清单成立：结论、撤回、解释都只针对一份");
    // 段号自己就能定位这一期：S04.1 只有一份档案拥有它。从前这里只认「当前聚焦」
    // 那一份，于是审另一份要先 deed session S04、审完再换回来——账本里多出一串焦点跳转。
    const ownerOf = (id) => (id ? doc.sessions.find((one) => one.segments.some((seg) => seg.id === id)) ?? null : null);
    const missing = wantedList.filter((id) => !ownerOf(id));
    if (missing.length > 0) {
      const have = doc.sessions.flatMap((one) => one.segments.map((seg) => seg.id));
      fail("账本里没有段 " + missing.join("、") + "：有的是 " + (have.join("、") || "（还没有段）"));
    }
    // 判定模块只问"在不在 / 写的是什么"：读盘这一步仍是外壳的。
    const probe = { exists: (file) => fs.existsSync(path.resolve(ROOT, file)) };
    const read = (file) => fs.readFileSync(path.resolve(ROOT, file), "utf8");
    const by = String(flags.as ?? "agent").trim() || "agent";
    // 多段：先把每一段的 plan 都算出来。任何一段说不通，一份都不出——
    // 否则人会拿到半批清单，然后忘记另一半为什么没有。
    const targets = wantedList.length === 0 ? [{ id: null, session: targetSession(doc, flags) }] : wantedList.map((id) => ({ id, session: ownerOf(id) }));
    const plans = targets.map(({ id, session }) => ({
      id,
      session,
      plan: reviewPlan({ flags: { ...flags, segment: id ?? undefined }, doc, session, probe, read }),
    }));
    const refused = plans.filter((one) => one.plan.refusal);
    if (refused.length > 0)
      return fail(refused.length === 1 ? refused[0].plan.refusal : refused.map((one) => "  " + (one.id ?? one.session.id) + " · " + one.plan.refusal).join("\n"));
    for (const { session, plan } of plans) RUN[plan.mode](plan, { flags, session, by });
  });
}
