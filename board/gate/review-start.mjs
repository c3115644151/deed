// board/gate/review-start：面板上「开始审查」那一下——出一份段审清单。
//
// 条件（有没有段可审、轮没轮到、要不要审、手上有没有一份在判）都在 core/policy/gates 里；
// 闸表关着时 applyGate 把它的原话交回去。这里只写这一行。
import { takingSegment } from "../../core/policy/segment.mjs";
import { lastBrief } from "../../core/policy/review/brief.mjs";
import { gatesOf } from "../../core/policy/gates.mjs";
import { foldEvents, hintOf, noticeOf, planBrief, recheck, rel, sessionOf, startSheet } from "./shared.mjs";

export const reviewStart = (root, action) => {
  const doc = foldEvents(root);
  const session = sessionOf(doc, action.session ?? null);
  // 面板上那一格本来就长在那一段上：不写段号就是它。
  const id = String(action.segment ?? "").trim() || (takingSegment(session)?.id ?? "");
  const seg = session.segments.find((one) => one.id === id);
  const at = action.at ?? new Date().toISOString();
  const made = planBrief(root, session, seg, at);
  const written = startSheet(
    root,
    (doc) => {
      // 锁里再问一次同一张闸表：两个标签页各按一次时，第二份不该落。
      recheck(doc, (one) => gatesOf(one, one.config).review, made);
      return {
      k: "review.brief",
      s: session.id,
      segment: id,
      brief: rel(root, made.file),
      guide: rel(root, made.guideFile),
      answer: rel(root, made.answerFile),
      tasks: made.todo,
      by: "user",
      via: "panel",
      };
    },
    made,
  );
  const nth = session.briefs.filter((one) => (one.segment ?? null) === id).length + 1;
  const prior = lastBrief(session, id);
  const said = [
    ...noticeOf(action.notice ?? "none", prior?.brief ?? ""),
    "审查清单 · " + rel(root, made.file) + "（审什么）· " + id + " 的第 " + nth + " 份",
    "  角色包 · " + rel(root, made.guideFile) + "（怎么审）",
    "  结论文件 · " + rel(root, made.answerFile) + "（改这一份，然后 deed review --submit）",
    ...hintOf(nth),
  ].join("\n");
  return { ...written, ok: true, said };
};
