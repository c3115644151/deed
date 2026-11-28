// policy/step/judgement: 审查通过只把这一段交回来：此刻轮到人判，它不是签收，也不是再审。
// 判决只能落在那份被判过的字节上：之后这一段又有了新活，那份结论就旧了（见 stale）。
import { awaitingJudgement } from "../../facts/review.mjs";
import { verdictStands } from "../review/stands.mjs";


export const judgeSeat = (session, segment) =>
  awaitingJudgement(session, segment) && verdictStands(session, segment) ? { kind: "judge", segment } : null;
