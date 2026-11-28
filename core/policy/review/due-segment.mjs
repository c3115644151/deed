// policy/review/due-segment: 段审该不该开始——结论立得住、免审、没可判的、还有没交的，四种都不出清单。
import { openSegment } from "../segment.mjs";
import { needsReview, reviewable } from "./gate.mjs";
import { verdictStands } from "./stands.mjs";
import { handOf } from "./hand.mjs";
import { dueSheet } from "./due-sheet.mjs";


export const dueSegment = (session, config) => {
  const segment = openSegment(session);
  if (!segment) return null;
  // 审查通过、而且那份结论判的还是现在这份内容：那一刻轮到人判，没有审查者的活。
  // 结论过期（之后又交了活）就得重新出清单——否则这一段永远停在"等判决"，
  // 该审的那一步谁都不动，作者在那边干等。
  if (verdictStands(session, segment)) return null;
  // 审查设置说这一段不用审：它的结局是 agent 封存，不是一份没人答的卷子。
  if (config && !needsReview(config, session, segment)) return null;
  // 一条交付都没有（全是没做、或全是放弃）：没有可判的东西，不出清单。
  if (!reviewable(session, segment)) return null;
  return dueSheet(session, segment, handOf(segment.id));
};
