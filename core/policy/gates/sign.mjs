// policy/gates/sign：签收这一格——这一期该结的都结了，才轮到人说那句话。
import { signBlockers } from "../sign/blockers.mjs";
import { periodOf } from "./shared.mjs";

export const signGate = (doc, session, config) => {
  if (!session) return { open: false, why: "还没有在推进的一期" };
  if (session.closeKind) return { open: false, why: "这一期已经" + (session.closeKind === "signed" ? (session.sign?.forced ? "强制签收" : "签收") : "搁下") };
  const blockers = signBlockers(doc, session, config);
  if (blockers.length > 0) return { open: false, why: blockers.join("；"), blockers };
  return { open: true, why: "", words: "", title: periodOf(doc, session) };
};
