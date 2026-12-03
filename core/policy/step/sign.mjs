// policy/step/sign: 段都关了——下一步把话交给签收的人；拦住他的是哪几句由 sign/ 说。
import { settledSegment } from "../../facts/segment.mjs";
import { signBlockers } from "../sign/blockers.mjs";


export const signSeat = (doc, session, segment, config) => {
  // 关了、或者活都已经有着落（旧账本要等下一条今天的行才重算 closedAt）：都算可以签。
  if (!segment || (segment.closedAt === null && !settledSegment(session, segment))) return null;
  const blockers = signBlockers(doc, session, config);
  return blockers.length === 0 ? { kind: "sign-clear", session } : { kind: "sign-blocked", session, blockers };
};
