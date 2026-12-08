// policy/step/fail-stuck: 不合格阻塞还没重新交付的条目。延后不是放弃：说"先重新交付"才是实话。
import { namedOf } from "./named.mjs";


export const failStuck = (session, segment, review) => {
  // 放弃是落过的决定，带着理由：它结清的是"这件事改主意不做了"，不是"还没做"。
  const stuck = namedOf(session, review).filter(
    (one) => one.status !== "done" && one.status !== "accepted" && one.status !== "dropped",
  );
  if (stuck.length === 0) return null;
  const gone = stuck.filter((one) => one.status === "deferred");
  if (gone.length > 0) return { kind: "fail-stuck-deferred", segment, review, gone };
  const findings = review?.findings?.length ?? 0;
  return { kind: "fail-stuck", segment, review, stuck, findings };
};
