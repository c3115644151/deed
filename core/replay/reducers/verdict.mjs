// review 域（二）：结论落下与被推翻。清单的发出与撤回在 brief.mjs。
// 纯重放：doc 与 ev 进，改 doc；不读盘、不看时钟。
import { judged } from "../../facts/segment-state.mjs";

import { reopenOnly, unsettle } from "../../facts/segment-state.mjs";

import { overturnedBy, superseded } from "../../facts/review-state.mjs";

import { acceptIn, reopenIn } from "../../facts/task-state.mjs";

import { meaningOf } from "../../events/index.mjs";

import { noway } from "../../facts/errors.mjs";

import { applyVerdict } from "../verdict/apply.mjs";

import { checkVerdict } from "../verdict/check.mjs";

import { sessionOf } from "../../facts/session-of.mjs";

import { segmentById } from "../../facts/segment.mjs";





export const HANDLERS = {
  "review.log": (doc, ev) => {        const session = sessionOf(doc, ev);
        const { segment, scope, sheet, live, meaning, rework, sessionRework, results, id } = checkVerdict(session, ev, meaningOf(ev));
        session.reviews.push({
          id, scope, segment: segment ? segment.id : null, goal: ev.goal ?? null, by: ev.by, verdict: ev.verdict,
          brief: ev.brief, findings: ev.findings ?? [], results, rework, what: ev.why ?? null, gaveUp: ev.gaveUp ?? [], v: meaning,
          at: ev.at, voidedAt: null, voidedBy: null, supersededBy: null,
        });
        for (const one of live) { superseded(one, ev.at, id); }
        applyVerdict({ session, ev, segment, scope, meaning, id, rework, sessionRework });
        return;
  },
  "verdict.pass": (doc, ev) => {        const session = sessionOf(doc, ev);
        const home = session.segments.find((one) => one.id === ev.segment);
        if (!home) noway(`这个会话里没有段 ${ev.segment}`, "not-here");
        if (home.judgedAt !== null) noway(`${home.id} 已经判过了（${home.judgedAt}）：账本不往回改`, "twice");
        if (home.verdict !== "pass") noway(`${home.id} 还没有审查通过：判决在审查通过之后才按得下去`, "too-early");
        for (const task of session.tasks)
          acceptIn(task, home.id);
judged(home, ev.at, ev.by);
        return;
  },
  // 执行者对着一条判定说清自己的做法：它不改那条判定，只把这句话记在同一段上。
  "review.rebut": (doc, ev) => {
        const session = sessionOf(doc, ev);
        const home = session.segments.find((one) => one.id === ev.segment);
        if (!home) noway(`这个会话里没有段 ${ev.segment}`, "not-here");
        if (!session.tasks.some((one) => one.id === ev.on))
          noway(`这一段里没有条目 ${ev.on}`, "not-here");
        session.rebuts.push({ segment: home.id, on: ev.on, rebut: ev.rebut, why: ev.why, by: ev.by, at: ev.at });
        return;
  },
  "review.overturn": (doc, ev) => {        const session = sessionOf(doc, ev);
        const review = session.reviews.find((one) => one.id === ev.review);
        if (!review) noway(`这个会话里没有结论 ${ev.review}`, "not-here");
        if (review.voidedAt !== null) noway(`结论 ${review.id} 已经作废过（${review.voidedBy}）`, "twice");
        overturnedBy(review, ev.at, ev.by, ev.why);
        // 推翻是一句「判错了」：它的逐条判定不能再被沿用。被后一份结论取代不是这个意思。
        // 推翻的痕迹已由 overturnedBy 记下。
        // 被推翻的是签收核对：它封过的段一起打开，活回到桌面上。
        if (review.scope === "session") {
          for (const one of session.segments) {
            if (one.sealedByReview !== review.id) continue;
            for (const task of session.tasks)
              reopenIn(task, one.id);
        unsettle(one);
          }
          return;
        }
        const segment = segmentById(session, review.segment);
        unsettle(segment);
        // 含义第 23 版起"审查通过"与"段落已关闭"分开了：旧行被推翻时两样都要撤回，
        // 否则重放出来的段既是"判过"又是"要审"，下一步与签收差各说一套。
        if (segment.closedAt !== null || segment.verdict === "pass") {
          for (const task of session.tasks)
            reopenIn(task, segment.id);
        reopenOnly(segment);
        }
        return;
  },
};
