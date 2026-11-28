// policy/sign/open-stop: 手上还开着的那一段为什么还不能封。
import { openSegment } from "../segment.mjs";
import { awaitingJudgement } from "../../facts/review.mjs";
import { needsReview, reviewable } from "../review/gate.mjs";
import { verdictStands } from "../review/stands.mjs";


export const openStop = (config, session) => {
  const shut = openSegment(session);
  if (!shut) return [];
  // 要审的段等审查者的 pass；免审的段等交付的人写清凭什么不审。同一句「还没有审查通过」
  // 放在免审段上是假话——没人会来审它。
  const owed = config ? needsReview(config, session, shut) && reviewable(session, shut) : true;
  if (awaitingJudgement(session, shut) && verdictStands(session, shut))
    return [shut.id + " 审查通过了，等你判决（这一段过不过，不是审查者说了算）"];
  return [
    owed
      ? shut.id + " 还没有审查通过（审查者判的是这一段通不通过）"
      : shut.id + ' 还没有封存（审查设置说这一段不用审：deed review --segment ' + shut.id + ' --skip --why "凭什么不审" 记下凭什么）',
  ];
};
