// policy/step/fail: 不合格仍在账本上——先看有没有阻塞的条目，再看清单，最后看账本上还有什么可结。
import { reviewOf } from "../review/verdict.mjs";
import { failStuck } from "./fail-stuck.mjs";
import { failBrief } from "./fail-brief.mjs";
import { failClosed } from "./fail-closed.mjs";


export const failSeat = (session, segment, state) => {
  if (state !== "fail") return null;
  const review = reviewOf(session, segment);
  return (
    failStuck(session, segment, review) ??
    failBrief(session, segment, review) ??
    failClosed(session, segment, review)
  );
};
