// cli/submit/dry.mjs：--check 走的那一路——只看清单这一面落不落得下去，
// 不记账、不跑命令，还印出这一次会落哪几条事件。
//
// 它替掉的是「改一条、再来一条」：清单有七处说不通时，从前要 submit 七次才知道。
// 与真记账共用同一份翻译（planEvents）与同一句拒绝（sayRefusals），所以它看到的就是
// 记账那一刻会看到的，不是另一套判断。
import { changedPaths } from "../../lib/store.mjs";
import { prints, weigh } from "../pins.mjs";
import { ROOT, commandSurface, nextId, targetSession, undoesOf } from "../session.mjs";
import { planEvents } from "../submit-body.mjs";
import { sayRefusals } from "./say.mjs";
import { fail } from "../session.mjs";

export function drySubmit({ plan, doc, flags }) {
  const one = targetSession(doc, flags);
  if (one.closeKind)
    fail("这一期已经" + (one.closeKind === "signed" ? "签收" : "搁下") + "：账本不往回改；要接着做就记一轮，会话自己开新一期");
  const scanned = changedPaths(ROOT);
  const outcome = planEvents({
    plan,
    session: one,
    firstNumber: Number(nextId(doc, "T").slice(1)),
    surface: commandSurface(),
    undoOf: undoesOf,
    observed: null,
    earlierRun: null,
    changed: scanned.changed,
    bytes: weigh(ROOT, scanned.changed),
    sha: prints(ROOT, scanned.changed),
    expectsOf: new Map(),
  });
  if (outcome.refusals.length > 0) sayRefusals(outcome.refusals);
  console.log("清单这一面没有落不下去的地方 · 这一次会落 " + outcome.events.length + " 条事件（--check 不记账、不跑命令）");
  for (const ev of outcome.events) console.log("  " + ev.k + (ev.id ? " · " + ev.id : ""));
}
