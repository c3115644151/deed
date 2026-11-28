// review 域（二）：结论落下与被推翻。清单的发出与撤回在 brief.mjs。
// 纯重放：doc 与 ev 进，改 doc；不读盘、不看时钟。
import { meaningOf, MEANING } from "../../events/index.mjs";
import { noway } from "../../facts/errors.mjs";
import { applyVerdict } from "../verdict/apply.mjs";
import { checkVerdict } from "../verdict/check.mjs";
import { sessionOf, taken } from "../../facts/session.mjs";
import { segmentById, segmentOf, nextSegment, nextOpen, settle, sealed, editable } from "../../facts/segment.mjs";
import { awaitingVerdict } from "../../facts/review.mjs";
import { taskOf, rederive, lastResultOf, settledSince } from "../../facts/task.mjs";
import { onTheSheet } from "../../facts/sheet.mjs";
import { awaitingJudgement } from "../../facts/review.mjs";

export const HANDLERS = {
  "review.log": (doc, ev) => {        const session = sessionOf(doc, ev);
        const { segment, scope, sheet, live, meaning, rework, sessionRework, results, id } = checkVerdict(session, ev, meaningOf(ev));
        session.reviews.push({
          id, scope, segment: segment ? segment.id : null, goal: ev.goal ?? null, by: ev.by, verdict: ev.verdict,
          brief: ev.brief, findings: ev.findings ?? [], results, rework, gaveUp: ev.gaveUp ?? [], v: meaning,
          at: ev.at, voidedAt: null, voidedBy: null, supersededBy: null,
        });
        for (const one of live) { one.voidedAt = ev.at; one.supersededBy = id; one.overturned = false; }
        applyVerdict({ session, ev, segment, scope, meaning, id, rework, sessionRework });
        return;
  },
  "verdict.pass": (doc, ev) => {        const session = sessionOf(doc, ev);
        const home = session.segments.find((one) => one.id === ev.segment);
        if (!home) noway(`这个会话里没有段 ${ev.segment}`);
        if (home.closedAt !== null) noway(`${home.id} 已经判过了（${home.closedAt}）：账本不往回改`);
        if (home.verdict !== "pass") noway(`${home.id} 还没有审查通过：判决在审查通过之后才按得下去`);
        for (const task of session.tasks)
          if (task.segment === home.id && task.status === "done") task.status = "accepted";
        home.judgedAt = ev.at;
        home.judgedBy = ev.by;
        home.closedAt = ev.at;
        return;
  },
  "review.overturn": (doc, ev) => {        const session = sessionOf(doc, ev);
        const review = session.reviews.find((one) => one.id === ev.review);
        if (!review) noway(`这个会话里没有结论 ${ev.review}`);
        if (review.voidedAt !== null) noway(`结论 ${review.id} 已经作废过（${review.voidedBy}）`);
        review.voidedAt = ev.at;
        review.voidedBy = ev.by;
        review.voidedWhy = ev.why;
        // 推翻是一句「判错了」：它的逐条判定不能再被沿用。被后一份结论取代不是这个意思。
        review.overturned = true;
        // 被推翻的是签收核对：它封过的段一起打开，活回到桌面上。
        if (review.scope === "session") {
          for (const one of session.segments) {
            if (one.sealedByReview !== review.id) continue;
            for (const task of session.tasks)
              if (task.segment === one.id && task.status === "accepted") task.status = "done";
            one.verdict = null;
            one.judgedAt = null;
            one.closedAt = null;
            one.sealedByReview = null;
            one.reviewVerdict = null;
            one.reviewAt = null;
            one.reviewBy = null;
          }
          return;
        }
        const segment = segmentById(session, review.segment);
        segment.reviewVerdict = null;
        segment.reviewAt = null;
        segment.reviewBy = null;
        segment.reviewedAt = null;
        segment.reviewedBy = null;
        // 含义第 23 版起"审查通过"与"段落已关闭"分开了：旧行被推翻时两样都要撤回，
        // 否则重放出来的段既是"判过"又是"要审"，下一步与签收差各说一套。
        if (segment.closedAt !== null || segment.verdict === "pass") {
          for (const task of session.tasks)
            if (task.segment === segment.id && task.status === "accepted") task.status = "done";
          segment.verdict = null;
          segment.judgedAt = null;
          segment.closedAt = null;
        }
        return;
  },
};
