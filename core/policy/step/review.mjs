// policy/step/review: 段审这一段该轮到谁——结论旧了、清单在身上、等清单、还是免审封存。
import { countIn } from "../task.mjs";
import { reviewState } from "../review/state.mjs";
import { staleSeat } from "./stale.mjs";
import { pinSeat } from "./pin.mjs";
import { missingSeat } from "./missing.mjs";
import { failSeat } from "./fail.mjs";


export const reviewSeat = (config, session, segment) => {
  const state = reviewState(config, session, segment);
  const total = countIn(session, segment).total;
  return (
    staleSeat(session, segment, state) ??
    pinSeat(config, session, segment, state) ??
    missingSeat(session, segment, state, total) ??
    failSeat(session, segment, state) ??
    // 走到这里只剩一种：审查设置说这一段不用审，而它还没封。
    { kind: "seal-exempt", segment, total }
  );
};
