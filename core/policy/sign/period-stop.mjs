// policy/sign/period-stop: 段都关了还不算这一期过完——要有人判「这一期做成的样子」。签收压在期审后面。
import { needsPeriodReview, periodReviewOf, periodState } from "../period.mjs";


export const periodStop = (session) => {
  if (!needsPeriodReview(session)) return [];
  const state = periodState(session);
  const live = periodReviewOf(session);
  const out = [];
  if (state === "missing")
    out.push(session.id + " 还没有期审：各段都关了，但这一期做成的样子还没有人判（deed review --all）");
  if (state === "stale")
    out.push(session.id + " 的期审结论早于之后的段变动：那份结论回答的不是这一期现在的事（deed review --all 另出一份）");
  if (state === "fail")
    out.push(
      session.id + " 的期审不合格还在案（" + (live?.by ?? "谁") + "）：" +
        ((live?.rework ?? []).length > 0
          ? "点名的 " + (live.rework).join("、") + " 判过之后，要的是再判一次这一期做成的样子（deed review --all）"
          : "要改就开新一期把要补的记进去"),
    );
  return out;
};
