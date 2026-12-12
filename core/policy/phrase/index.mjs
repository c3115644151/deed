// policy/phrase: 每种状态那段人话的表。这里只查表，不判——判断全在 step/（它一个字也不读）。
import { begin, needGoal, openSegmentSay } from "./start.mjs";
import { phaseOpen, phasePlan } from "./roadmap.mjs";

import { claimed, deliver, periodClosed, pinFiles, signBlocked, signClear } from "./segment.mjs";
import { missingFresh } from "./review.mjs";
import { failDropped, failFresh, failNewPeriod, failRestart, failStuck, failStuckDeferred } from "./fail.mjs";

const SAY = {
  begin,
  "need-goal": needGoal,
  "phase-open": phaseOpen,
  "phase-plan": phasePlan,
  "open-segment": openSegmentSay,
  "sign-clear": signClear,
  "sign-blocked": signBlocked,
  "period-closed": periodClosed,
  deliver,
  claimed,
  "pin-files": pinFiles,
  "verdict-missing-fresh": missingFresh,
  "fail-stuck-deferred": failStuckDeferred,
  "fail-stuck": failStuck,
  "fail-fresh": failFresh,
  "fail-new-period": failNewPeriod,
  "fail-dropped": failDropped,
  "fail-restart": failRestart,
};


// kind 跟着一起交出去：调用方要「按下一步决定开哪一屏」时，比的是这一步是哪一件事，
// 不是那句人话。从前板面拿中文名词当枚举（"判决"/"签收"）比，话术改一个字，屏就静悄悄开错。
// segment 也一起交：屏上要把按钮画在「哪一段」上，渲染层不该再从人话里把段号截出来。
export const phrase = (seat) => ({ kind: seat.kind, segment: seat.segment ?? null, ...SAY[seat.kind](seat) });
