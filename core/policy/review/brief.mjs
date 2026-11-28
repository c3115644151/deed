// policy/review/brief: 审查者手上那份清单是哪一份、还新不新鲜。
import { tasksIn } from "../task.mjs";


// The document the reviewer is holding for this segment: the last one handed
// out. A verdict answers this one or it is answering something nobody read.
export const lastBrief = (session, segmentId) =>
  session.briefs.filter((one) => one.segment === segmentId).at(-1) ?? null;

// 手上那份清单还新鲜吗：发出去之后这一段没有再动过，也还没有人回答。
// 新鲜的、没人回答的那份，下一步是落结论——再发一份只会让审查者去读旧纸。
// 清单是一份固定的卷子：它写的是"这几条、这几份交付"。段里新加的条目不在卷子上，
// 它们进的是下一份——以前任何一次交付都让整份清单作废，于是作者每交一条就换一份，
// 审查者手上的活被反复作废，一份也判不完。
const movedSince = (session, segment, at, only = null) => {
  const times = tasksIn(session, segment)
    .filter((one) => only === null || only.includes(one.id))
    .flatMap((one) => [one.touchedAt, ...one.evidence.map((proof) => proof.at), ...(one.undone ?? []).map((gone) => gone.at)])
    .filter(Boolean)
    .sort();
  const last = times[times.length - 1] ?? null;
  return last !== null && last > at;
};

const sheetOf = (brief) => (Array.isArray(brief?.tasks) ? brief.tasks : null);


export const sheetHolds = (session, segment) => {
  const handed = lastBrief(session, segment.id);
  if (!handed || handed.withdrawnAt !== undefined) return false;
  if (session.reviews.some((one) => one.scope !== "session" && one.brief === handed.brief)) return false;
  return !movedSince(session, segment, handed.at, sheetOf(handed));
};


export const freshBrief = (session, segment) => {
  const handed = lastBrief(session, segment.id);
  if (!handed) return null;
  // 撤回过的清单不再是"手上这一份"：它作废了，下一步是重新发一份。
  if (handed.withdrawnAt !== undefined) return null;
  if (session.reviews.some((one) => one.scope !== "session" && one.brief === handed.brief)) return null;
  return sheetHolds(session, segment) ? handed : null;
};
