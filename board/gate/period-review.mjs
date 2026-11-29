// board/gate/period-review：面板上「整期审」那一下——出一份期审清单。
//
// 两条条件：这一期到了期审的时候（各段都关了）、手上没有一份还没回答的期审清单。
import { needsPeriodReview, lastPeriodBrief } from "../../core/policy/period.mjs";
import { demand, foldEvents, planWhole, rel, sessionOf, startSheet } from "./shared.mjs";

export const periodReview = (root, action) => {
  const doc = foldEvents(root);
  const session = sessionOf(doc, action.session ?? null);
  if (!session) demand("还没有在推进的一期");
  if (!needsPeriodReview(session)) demand("这一期还不到期审的时候");
  const handed = lastPeriodBrief(session);
  if (handed && handed.answeredBy === null && handed.withdrawnAt === undefined)
    return { ok: true, said: "期审清单已经出过，正在判：" + String(handed.brief), ev: null };
  const at = action.at ?? new Date().toISOString();
  const made = planWhole(root, session, at);
  const written = startSheet(
    root,
    () => ({
      k: "review.brief",
      s: session.id,
      scope: "session",
      goal: session.goal?.text ?? "这一期没有写下目的",
      brief: rel(root, made.file),
      guide: rel(root, made.guideFile),
      by: "user",
      via: "panel",
    }),
    made,
  );
  const nth = session.briefs.filter((one) => (one.scope ?? "segment") === "session").length + 1;
  const said = [
    "期审清单 · " + rel(root, made.file) + "（审什么）· " + session.id + " 的第 " + nth + " 份",
    "  角色包 · " + rel(root, made.guideFile) + "（怎么审）· 两份一起交给审查者",
  ].join("\n");
  return { ...written, ok: true, said };
};
