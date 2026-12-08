// policy/review/brief: 审查者已发出的那份清单是哪一份、还新不新鲜。
import { tasksIn } from "../task.mjs";


// The document the reviewer is holding for this segment: the last one handed
// out. A verdict answers this one or it is answering something nobody read.
export const lastBrief = (session, segmentId) =>
  session.briefs.filter((one) => one.segment === segmentId).at(-1) ?? null;

const sheetOf = (brief) => (Array.isArray(brief?.tasks) ? brief.tasks : null);


// 已发出的那份清单还算数吗：没撤回、还没有人回答。
// 从前这里还问「发出去之后这一段动过没有」——那件事在审期间本来就不该发生：
// 段是冻的，动不了；真动了，该由「这一段在审、不能交付」那道门去拦，不该在结论这里判。
export const sheetHolds = (session, segment) => {
  const handed = lastBrief(session, segment.id);
  if (!handed || handed.withdrawnAt !== undefined) return false;
  if (session.reviews.some((one) => one.scope !== "session" && one.brief === handed.brief)) return false;
  return true;
};


export const freshBrief = (session, segment) => {
  const handed = lastBrief(session, segment.id);
  if (!handed) return null;
  // 撤回过的清单不再是"手上这一份"：它作废了，下一步是重新发一份。
  if (handed.withdrawnAt !== undefined) return null;
  if (session.reviews.some((one) => one.scope !== "session" && one.brief === handed.brief)) return null;
  return handed;
};
