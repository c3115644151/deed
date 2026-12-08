// policy/review/target: 现在该审哪一段。
//
// 审查不锁段：段由活自己关（§17.3），所以「可审的那一段」不能只在没关的段里找——
// 最后一条活一交，段就关了，而它正是最该看直接的那一段。从最新的一段往前找，
// 能找到一份出得出来的清单就是它；已发出的那份还没人回答的跳过（那是正在判，不是新目标）。
import { awaitingVerdict } from "../../facts/review.mjs";
import { sheetNow } from "./sheet-now.mjs";

export const reviewTarget = (config, session) => {
  const segments = [...(session?.segments ?? [])].reverse();
  for (const segment of segments) {
    if (awaitingVerdict(session, segment)) continue;
    if (sheetNow(config, session, segment).ok) return segment;
  }
  return null;
};
