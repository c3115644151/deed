// cli/verbs/submit/batch.mjs：真跑、真记、记完接着说——三段按顺序，判断都不在这里。
//   --run 那一侧：跑没跑、复用哪一次、要不要落缓存，都在 submit/observed.mjs。
//   清单到事件的那一半是纯的：给它清单、这一期、以及这里量出来/跑出来的事实，它吐 { events, refusals }。
import { ROOT, load } from "../../session.mjs";
import { observeRun } from "../../submit/observed.mjs";
import { runGate } from "../../submit/gate.mjs";
import { sayRun } from "../../submit/run.mjs";
import apply from "./apply.mjs";
import claiming from "./claiming.mjs";
import land from "./land.mjs";

export default function batch({ flags, file, plan, command, expectExit }) {
  const { earlierRun, observed } = observeRun({ root: ROOT, past: load().events, command, expectExit });
  runGate(observed, expectExit);
  sayRun(observed, { reused: earlierRun !== null });
  const { expectsOf, checkedOf } = claiming({ plan, observed });
  const { doc, evs, said, brokenAfter } = apply({ flags, plan, observed, earlierRun, expectsOf, checkedOf });
  land({ flags, file, doc, evs, said, brokenAfter });
}
