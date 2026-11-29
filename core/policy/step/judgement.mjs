// policy/step/judgement: 审查通过只把这一段交回来：此刻轮到人判，它不是签收，也不是再审。
// 判决只能落在那份被判过的字节上：之后这一段又有了新活，那份结论就旧了（见 stale）。
import { judgeReady } from "../gates/judgement.mjs";


// 「此刻等你判决」只有一个定义（gates/judgement.mjs 的 judgeReady）：结论在案、那段内容
// 没再动过。这里与签收、闸表问的是同一句。
export const judgeSeat = (session, segment) =>
  judgeReady(session, segment) ? { kind: "judge", segment } : null;
