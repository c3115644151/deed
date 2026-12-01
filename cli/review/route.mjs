// cli/review/route.mjs
// 这一次 review 走哪条路：--due 的机器问答、--skip 的封存、--all 的期审、
// 以及段里的撤回 / 出清单 / 落结论。顺序就是命令的顺序，别处不再排一遍。
//
// 纯的：不读盘、不写盘、不印话。每一条路交回一份 plan（或一句 refusal），
// 由 cli/verbs/review.mjs 去读盘、记账、印话。

import { reviewDue } from "../../core/policy/review/due.mjs";
import { sealPlan } from "./seal.mjs";
import { periodAnswerPlan } from "./period-answer.mjs";
import { periodSheetPlan } from "./period-sheet.mjs";
import { segmentDoor } from "./segment-door.mjs";
import { segmentAnswerPlan } from "./segment-answer.mjs";
import { segmentSheetPlan } from "./segment-sheet.mjs";
import { withdrawPlan } from "./withdraw.mjs";
import { rebutPlan } from "./rebut.mjs";

const dueAnswer = (due) => due ?? { kind: null };

export const reviewPlan = ({ flags, doc, session, probe, findings, rework, result }) => {
  // 宿主插件问这一句：有没有该审的、清单在哪、交给哪个名字。只读。
  if (flags.due) return { mode: "due", answer: dueAnswer(reviewDue(doc, doc.config)) };
  // 解释不判对错、不改判定：它是一条账本事实，判完之后也写得下。
  if (flags.rebut) return rebutPlan({ flags, session });
  if (flags.skip) return sealPlan({ flags, session, config: doc.config });
  if (flags.all) {
    if (flags.segment) return { refusal: "--all 判的是整期：--all 与 --segment 一次只用一个" };
    if (flags.verdict) return periodAnswerPlan({ flags, session, probe, findings, rework });
    return periodSheetPlan({ doc });
  }
  const door = segmentDoor({ flags, session });
  if (door.refusal) return door;
  const seg = door.seg;
  if (flags.withdraw) return withdrawPlan({ flags, session, seg });
  if (flags.verdict) return segmentAnswerPlan({ flags, session, seg, probe, findings, rework, result });
  return segmentSheetPlan({ doc, seg });
};
