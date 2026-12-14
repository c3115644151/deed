// cli/verbs/open/target.mjs：这一期归哪个计划段——开档之前只有这一件事要问。
// 计划段从整体计划里来：有进行中的段就用它，没有就认 --phase 点名的那个；两者都没有就不开。
import { fail, load } from "../../session.mjs";

export default function target(flags) {
  const { doc: before } = load();
  const wanted = flags.phase === undefined ? null : String(flags.phase);
  if (!before.roadmap) {
    if (wanted) fail("这个工作区还没有整体计划：先 deed roadmap --goal \"…\"");
    return { phase: null, before };
  }
  const active = before.roadmap.active;
  const phase = active ?? wanted;
  if (!phase)
    fail("整体计划没有进行中的计划段：先 deed phase add P1 --title \"…\"，再用 deed open --phase P1");
  if (wanted && active && wanted !== active)
    fail("计划段 " + active + " 还在进行：先把它下面的期签收或搁下");
  return { phase, before };
}
