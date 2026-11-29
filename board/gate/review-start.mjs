// board/gate/review-start：面板上「开始审查」那一下——出一份段审清单。
//
// 五道条件，每一条都对应一句面板上的话：有段可审、段在、段没判过、段轮到了、这一段有新改动。
// 已经有一份在手上时不写第二行——那一下只是把路径再报一遍。
import { segmentById } from "../../core/facts/segment.mjs";
import { awaitingVerdict } from "../../core/facts/review.mjs";
import { openSegment, queuedSegments, takingSegment } from "../../core/policy/segment.mjs";
import { needsReview } from "../../core/policy/review/gate.mjs";
import { lastBrief } from "../../core/policy/review/brief.mjs";
import { demand, foldEvents, hintOf, noticeOf, planBrief, rel, sessionOf, startSheet } from "./shared.mjs";

// 手里那一份交出去、还没人回答：这一段此刻在判，按钮不该亮。
const handOut = (session, segmentId) => awaitingVerdict(session, segmentById(session, segmentId));

export const reviewStart = (root, action) => {
  // 面板上那一格本来就长在收活的那一段上：不写段号就是它。
  const asked = String(action.segment ?? "").trim();
  const doc = foldEvents(root);
  const id = asked || (takingSegment(sessionOf(doc, action.session ?? null))?.id ?? "");
  if (!id) demand("现在没有正在做的段：没有可审的东西");
  const session = sessionOf(doc, action.session ?? null);
  if (!session) demand("还没有在推进的一期");
  const seg = session.segments.find((one) => one.id === id);
  if (!seg) demand("账本里没有段 " + id);
  if (seg.closedAt !== null) demand(id + " 已经判过了");
  // 清单预排的段只在队列里：前面那段判过、关闭之后它才接过活。轮到它之前，
  // 面板这一格也不该能按——判一个还不收活的段，等于拿一份清单问一个还没成形的问题。
  if (queuedSegments(session).some((one) => one.id === id))
    demand(id + " 还没轮到（现在收活的是 " + (openSegment(session)?.id ?? "（没有）") + "）：清单预排的那一段只记条目");
  // 已经有一份在手上：按第二次只是把路径再报一遍，不是再写一份。回执不带 ev，
  // 免得屏上写成「又记了一条」。
  if (handOut(session, id))
    return { ok: true, said: id + " 已经出过清单，正在判：" + String(lastBrief(session, id).brief), ev: null };
  if (!needsReview(doc.config, session, seg)) demand(id + " 没有新改动要审");
  const at = action.at ?? new Date().toISOString();
  const made = planBrief(root, session, seg, at);
  const written = startSheet(
    root,
    () => ({
      k: "review.brief",
      s: session.id,
      segment: id,
      brief: rel(root, made.file),
      guide: rel(root, made.guideFile),
      tasks: made.todo,
      by: "user",
      via: "panel",
    }),
    made,
  );
  const nth = session.briefs.filter((one) => (one.segment ?? null) === id).length + 1;
  const prior = lastBrief(session, id);
  const said = [
    ...noticeOf(action.notice ?? "none", prior?.brief ?? ""),
    "审查清单 · " + rel(root, made.file) + "（审什么）· " + id + " 的第 " + nth + " 份",
    "  角色包 · " + rel(root, made.guideFile) + "（怎么审）· 两份一起交给审查者",
    ...hintOf(nth),
  ].join("\n");
  return { ...written, ok: true, said };
};
