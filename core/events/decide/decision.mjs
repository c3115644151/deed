// events/decide/decision: 四格那一条事件的头几问——哪一版才有它、落进哪一格、谁写的。
import { need, MEANING, meaningOf } from "../shape.mjs";
import { TARGETS, targetShape } from "./targets.mjs";

// 四格退场之后，这条事件只剩"读旧行"这一种用处：凡是按这一版或更新的含义写的行，
// 记账之前就拒——包括命令行、面板与任何别的写者，它们走的是同一个校验。
export const DECIDE_RETIRED = "四格退场了：讨论的产物是速记与可选计划文档（docs/DESIGN.md）";

export const check = (ev) => {
  if (meaningOf(ev) >= MEANING.decideRetired) throw new Error(DECIDE_RETIRED);
  if (meaningOf(ev) < MEANING.decideTable)
    throw new Error("decision 是含义第 " + MEANING.decideTable + " 版才有的事件：v 要写 " + MEANING.decideTable);
  need(ev, "target");
  if (!TARGETS.includes(ev.target))
    throw new Error("decision 的 target 只认 " + TARGETS.join(" / ") + "：" + String(ev.target));
  need(ev, "by");
  targetShape(ev);
};
