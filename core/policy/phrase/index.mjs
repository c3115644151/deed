// policy/phrase: 每种状态那段人话的表。这里只查表，不判——判断全在 step/（它一个字也不读）。
import { begin, openSegmentSay } from "./start.mjs";
import { topicEstablish, topicExport, topicRelease } from "./topics.mjs";
import { periodFail, periodRestart, periodStart, periodVerdict } from "./period.mjs";
import { deliver, judge, pinFiles, sealExempt, signBlocked, signClear } from "./segment.mjs";
import { missingFresh, missingRetry, missingStart, staleFresh, staleRestart } from "./review.mjs";
import { failDropped, failFresh, failNewPeriod, failRestart, failStuck, failStuckDeferred } from "./fail.mjs";

const SAY = {
  begin,
  "open-segment": openSegmentSay,
  "topic-establish": topicEstablish,
  "topic-release": topicRelease,
  "topic-export": topicExport,
  "period-verdict": periodVerdict,
  "period-restart": periodRestart,
  "period-fail": periodFail,
  "period-start": periodStart,
  judge,
  "sign-clear": signClear,
  "sign-blocked": signBlocked,
  deliver,
  "pin-files": pinFiles,
  "verdict-stale-fresh": staleFresh,
  "verdict-stale-restart": staleRestart,
  "verdict-missing-fresh": missingFresh,
  "verdict-missing-start": missingStart,
  "verdict-missing-retry": missingRetry,
  "fail-stuck-deferred": failStuckDeferred,
  "fail-stuck": failStuck,
  "fail-fresh": failFresh,
  "fail-new-period": failNewPeriod,
  "fail-dropped": failDropped,
  "fail-restart": failRestart,
  "seal-exempt": sealExempt,
};


export const phrase = (seat) => SAY[seat.kind](seat);
