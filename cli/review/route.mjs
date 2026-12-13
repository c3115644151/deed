// cli/review/route.mjs
// 这一次 review 走哪条路：--due 的机器问答、--submit 读结论文件、段里的撤回 / 出清单。
// 顺序就是命令的顺序，别处不再排一遍。
//
// 纯的：不读盘、不写盘、不印话。每一条路交回一份 plan（或一句 refusal），
// 由 cli/verbs/review.mjs 去读盘、记账、印话。

import { reviewDue } from "../../core/mechanisms/executors/review.mjs";
import { segmentDoor } from "./segment-door.mjs";
import { submitPlan } from "./submit.mjs";
import { segmentSheetPlan } from "./segment-sheet.mjs";
import { withdrawPlan } from "./withdraw.mjs";
import { rebutPlan } from "./rebut.mjs";

const dueAnswer = (due) => due ?? { kind: null };

export const reviewPlan = ({ flags, doc, session, probe, read }) => {
  // 宿主插件问这一句：有没有该审的、清单在哪、交给哪个名字。只读。
  if (flags.due) return { mode: "due", answer: dueAnswer(reviewDue(doc, doc.config)) };
  // 解释不判对错、不改判定：它是一条账本事实，判完之后也写得下。
  if (flags.rebut) return rebutPlan({ flags, session });
  // 结论从文件里交回来：找清单、读结论文件、校验，整批成或整批拒。
  if (flags.submit) return submitPlan({ flags, session, probe, read });
  // --why 只属于撤回与解释；结论的理由写在结论文件的「为什么」里，不能静默吞掉。
  if (flags.why && !flags.withdraw && !flags.rebut)
    return { refusal: "--why 不再跟结论一起用：跳过与不通过的理由写在结论文件的「为什么」里，再 deed review --submit" };
  if (flags.on && !flags.rebut) return { refusal: "--on 只跟 --rebut 一起用：说清是对着哪一条判定写的" };
  // 审查随时可发起：不点段名时，范围就是当前这一段里已交付、还没被判过的条目。
  // 手上有一份等结论的清单，撤回与写结论都先找它。
  const door = segmentDoor({ flags, session, config: doc.config });
  if (door.refusal) return door;
  const seg = door.seg;
  if (flags.withdraw) return withdrawPlan({ flags, session, seg });
  return segmentSheetPlan({ doc, seg, session });
};
