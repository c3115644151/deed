// policy/step/sign: 段都关了——下一步把话交给签收的人；拦住他的是哪几句由 sign/ 说。
import { signBlockers } from "../sign/blockers.mjs";


export const signSeat = (doc, session, segment, config) => {
  if (segment.closedAt === null) return null;
  const blockers = signBlockers(doc, session, config);
  return blockers.length === 0 ? { kind: "sign-clear", session } : { kind: "sign-blocked", session, blockers };
};
