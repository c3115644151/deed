// policy/step/review: 段审这一段该轮到谁——结论旧了、清单在身上、等清单、还是免审封存。
import { countIn } from "../task.mjs";
import { reviewable } from "../review/gate.mjs";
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
    // 要审、可是一条交付都没有：没有可判的东西（T173）。走到这里原来会叫人去起审查，
    // 那份清单里只有「放弃」这一种记录，审查者看完只能提问。
    (state === "empty" ? { kind: "empty-segment", segment, total } : null) ??
    // 走到这里只剩一种：审查设置说这一段不用审，而它还没封。
    { kind: "seal-exempt", segment, total }
  );
};
