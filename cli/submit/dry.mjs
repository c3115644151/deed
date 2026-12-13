// cli/submit/dry.mjs：--check 走的那一路——只看清单这一面落不落得下去，
// 不记账、不跑命令，还印出这一次会落哪几条事件。
//
// 它替掉的是「改一条、再来一条」：清单有七处说不通时，从前要 submit 七次才知道。
// 与真记账共用同一份翻译（planEvents）与同一句拒绝（sayRefusals），所以它看到的就是
// 记账那一刻会看到的，不是另一套判断。
import { ROOT, commandSurface, nextId, targetSession, undoesOf } from "../session.mjs";
import { planEvents } from "../submit-body.mjs";
import { sayRefusals } from "./say.mjs";
import { fail } from "../session.mjs";

// 标准里那个数与交付行里那个数自相矛盾：不跑命令也看得出来，就在 --check 这一刻说。
// 抄错一个数（49 写成 43）就是从这里漏过去的：记账时不比，事后只能作废重开。
const numberMismatch = (item) => {
  const want = /=>\s*(\d+)\s*(?:pass|tests|通过)/u.exec(item.criteria ?? "");
  const said = /(\d+)\s*\/\s*(\d+)/u.exec(item.claim ?? "");
  if (!want || !said) return null;
  const total = Number(said[2]);
  const pass = Number(said[1]);
  if (Number(want[1]) === pass) return null;
  if (Number(want[1]) === total && pass !== total) return null;
  return item.id + " 的标准说「" + want[1] + " pass」，交付行写的是 " + said[1] + "/" + said[2] + "：两处数不一致，先对一下再记账";
};

export function drySubmit({ plan, doc, flags }) {
  const one = targetSession(doc, flags);
  if (one.closeKind)
    fail("这一期已经" + (one.closeKind === "signed" ? (one.sign?.forced ? "强制签收" : "签收") : "搁下") + "：账本不回溯；继续工作请记录一轮，系统会开新一期");
  const outcome = planEvents({
    plan,
    session: one,
    firstNumber: Number(nextId(doc, "T").slice(1)),
    surface: commandSurface(),
    undoOf: undoesOf,
    observed: null,
    earlierRun: null,
    expectsOf: new Map(),
  });
  if (outcome.refusals.length > 0) sayRefusals(outcome.refusals);
  // 落得下去，但数对不上：不拒（可能这条本来就要改数），只是现在说一句——记账之后就晚了。
  for (const item of plan.items) {
    if (item.box !== "x" || !item.claim) continue;
    const said = numberMismatch(item);
    if (said) console.log("  ! " + said);
  }
  console.log("清单这一面没有落不下去的地方 · 这一次会落 " + outcome.events.length + " 条事件（--check 不记账、不跑命令）");
  // 事件名不足以核对：读到「task.add · T7」还得回头翻清单对号。标题也从这一份里取（账本里已经有就更准）。
  for (const ev of outcome.events) {
    const title = ev.title ?? (ev.id ? (one.tasks.find((task) => task.id === ev.id)?.title ?? null) : null);
    console.log("  " + ev.k + (ev.id ? " · " + ev.id : "") + (title ? " · " + title : ""));
  }
}
