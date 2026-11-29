// 人只在面板上出手：签收（议题那一层还没做，闸先占位）。命令行那条路关掉了，
// 命令行那条路关掉了，因为「人按的」与「程序跑的」必须在账本上分得开：
// 面板只收本机、只收同源，落下的行写着 by 与 via:"panel"。
import { segmentById } from "../core/facts/segment.mjs";
import { awaitingVerdict } from "../core/facts/review.mjs";
import { awaitingJudgement } from "../core/facts/review.mjs";
import { signBlockers } from "../core/policy/sign/blockers.mjs";
import { debt } from "../core/policy/sign/debt.mjs";
import { openSegment, queuedSegments, takingSegment } from "../core/policy/segment.mjs";
import { needsReview, reviewable } from "../core/policy/review/gate.mjs";
import { needsPeriodReview, lastPeriodBrief } from "../core/policy/period.mjs";
import { hasBody } from "../core/policy/step/topics.mjs";

// 面板按下「开始审查」之后，这一行由面板自己写：出清单的规划与写盘在 lib/brief，
// 与命令行同一个实现，但**不经过命令行**——账本里 by/via 记的是「人在面板上按的」，
// 这一点只有在面板进程自己写的时候才是事实。
import { fold } from "../core/fold.mjs";
import { reviewStart } from "./gate/review-start.mjs";
import { signGate } from "./gate/sign.mjs";
import { judgementGate } from "./gate/judgement.mjs";
import { topicEstablish, topicRelease } from "./gate/topics.mjs";
import { periodReview } from "./gate/period-review.mjs";
import { readEvents } from "../lib/store.mjs";
const foldEvents = (root) => fold(readEvents(root));

// 手里那一份交出去、还没人回答：这一段此刻在判，按钮不该亮。
const handOut = (session, segmentId) => awaitingVerdict(session, segmentById(session, segmentId));

// 这一期叫什么：第几期。它只是一个标题，从账本里数得出来。
const periodOf = (doc, session) => "第 " + (doc.sessions.indexOf(session) + 1) + " 期";

const sessionOf = (doc, id) =>
  id ? doc.sessions.find((one) => one.id === id) ?? null : (doc.sessions.at(-1) ?? null);

// 现在这一页上有哪几个闸是开着的，以及为什么关着——面板只画开着的那些。
export function gatesOf(doc, config = doc.config) {
  const session = sessionOf(doc, null);
  const sign = (() => {
    if (!session) return { open: false, why: "还没有在推进的一期" };
    if (session.closeKind) return { open: false, why: "这一期已经" + (session.closeKind === "signed" ? "签收" : "搁下") };
    const blockers = signBlockers(doc, session, config);
    if (blockers.length > 0) return { open: false, why: blockers.join("；"), blockers };
    return { open: true, why: "", words: "", title: periodOf(doc, session) };
  })();
  // 判决：审查通过之后由人按的那一下。它一次只对一段——就是手上那一段。
  const shut = session ? openSegment(session) : null;
  const judgement = awaitingJudgement(session, shut)
    ? {
        open: true,
        why: "",
        segment: shut.id,
        at: shut.reviewAt ?? null,
      }
    : { open: false, why: "没有等你判决的段" };
  // 讨论域的两下：成立（统合要点成正文后由人认）与锁定（允许出口为任务）。
  const topics = session ? (session.topics ?? []) : [];
  // 「有没有正文」问判断层那一句：面板闸、渲染、下一步三处都用它（原来各写一遍，走散过一次）。
  const establish = topics.find((one) => one.state === "draft" && hasBody(one));
  const release = topics.find((one) => one.state === "established");
  const topicEstablish = establish
    ? { open: true, why: "", topic: establish.id, title: establish.title, body: establish.body }
    : { open: false, why: topics.some((one) => one.state === "draft") ? "议题还没有正文：先统合要点" : "没有等你确认成立的议题" };
  const topicRelease = release
    ? { open: true, why: "", topic: release.id, title: release.title }
    : { open: false, why: "没有等你确认出口的议题" };
  // 开始审查：段审与期审都由人按下才开始。
  // 「收活的那一段」由 takingSegment 说（清单排在后头的段不算）——面板渲染也问它；
  // 这里原来用 openSegment（第一个没关的段），于是排队段存在时，规则说「可以审」而页面上没有按钮。agent 与系统不擅自启动——这是用户定下的规矩
  // （审查必须经过人同意），所以出清单那条命令在命令行那头是关着的。
  const review = (() => {
    if (!session) return { open: false, why: "还没有在推进的一期" };
    if (session.closeKind) return { open: false, why: "这一期已经结束" };
    const seg = session ? takingSegment(session) : null;
    if (!seg) return { open: false, why: "没有正在做的段" };
    if (!reviewable(session, seg)) return { open: false, why: seg.id + " 没有交付，也没有在案结论：这一段不用审，直接封" };
    if (handOut(session, seg.id)) return { open: false, why: seg.id + " 的清单交出去了，正在判" };
    if (!needsReview(doc.config, session, seg)) return { open: false, why: seg.id + " 没有新改动要审" };
    return { open: true, why: "", segment: seg.id, title: seg.id };
  })();
  const periodReview = (() => {
    if (!session) return { open: false, why: "还没有在推进的一期" };
    if (session.closeKind) return { open: false, why: "这一期已经结束" };
    if (!needsPeriodReview(session)) return { open: false, why: "这一期还不到期审的时候：段都关了、没有未做与未判之后才有这一层" };
    const handed = lastPeriodBrief(session);
    if (handed && handed.answeredBy === null && handed.withdrawnAt === undefined)
      return { open: false, why: "期审清单交出去了，正在判" };
    return { open: true, why: "", title: periodOf(doc, session) };
  })();
  return { review, periodReview, sign, judgement, topicEstablish, topicRelease };
}

const demand = (text) => {
  const error = new Error(text);
  error.isGateRefusal = true;
  throw error;
};

// 按下其中一个：写一行、返回写完的文档。条件不满足就抛（消息就是面板上那句话）。
export function applyGate(root, action = {}) {
  const kind = String(action.action ?? "");
  if (kind === "review-start") return reviewStart(root, action);
  if (kind === "period-review") return periodReview(root, action);
  if (kind === "sign") return signGate(root, action);
  if (kind === "judgement") return judgementGate(root, action);
  if (kind === "topic-establish") return topicEstablish(root, action);
  if (kind === "topic-release") return topicRelease(root, action);
  demand("面板不认这个闸：" + (kind || "（空）"));
}

