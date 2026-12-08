// policy/review/due-segment: 段审该不该开始——已发出的那份还没人回答就先落它，否则问 target 该审哪一段，
// 能不能出清单问 sheet-now。
import { awaitingVerdict } from "../../facts/review.mjs";
import { handOf } from "./hand.mjs";
import { dueSheet } from "./due-sheet.mjs";
import { reviewTarget } from "./target.mjs";

export const dueSegment = (session, config) => {
  // 手上还有一份没人回答的清单：现在这一件活是"把那份结论落下来"，不是另找一个目标。
  // （认不出这一件，宿主就永远等不到 needs:"verdict"，审查者一次也起不来。）
  const awaiting = [...session.segments].reverse().find((one) => awaitingVerdict(session, one)) ?? null;
  const segment = awaiting ?? reviewTarget(config, session);
  if (!segment) return null;
  return dueSheet(session, segment, handOf(segment.id));
};
