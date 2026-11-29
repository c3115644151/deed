// cli/review/period-sheet.mjs
// 期审清单出不出：只在面板上按得动、期审到没到时候、手上那份还在不在。
// 出去的是"这一期做成的样子"，两份文件（清单与角色包）一起交给期审的人。
//
// 纯的：不读盘、不写盘、不印话。文件在不在由调用者传进来的 probe 回答——
// 这里只问"还在不在"，不碰 fs。

import { periodFresh } from "../../core/policy/period.mjs";
import { openSegment } from "../../core/policy/segment.mjs";
import { lastPeriodBrief, needsPeriodReview } from "../../core/policy/period.mjs";
import { decided, refuse } from "./refusal.mjs";

export const periodSheetPlan = ({ flags, session, probe }) =>
  decided(() => {
    // 同段审：这条拒绝没有开关能绕过——面板按下时由面板自己写那一行。
    refuse(
      "出期审清单这件事只在面板上按：审查必须经过你同意（agent 或系统都不擅自启动）——" +
        "打开 deed panel，等「开始审查」那个按钮亮起来按下去",
    );
    if (!needsPeriodReview(session))
      refuse(
        "这一期还不到期审的时候：段都关了、没有未做与未判之后才有这一层" +
          (openSegment(session) ? "（" + openSegment(session).id + " 还开着）" : "（还有条目没交付或没判）") +
          "；到那时候用 deed review --all 出期审清单",
      );
    const handed = lastPeriodBrief(session);
    if (handed && periodFresh(session)) {
      if (probe.exists(handed.brief))
        return { mode: "period-reuse", brief: handed.brief };
    }
    return { mode: "period-sheet", extra: flags.auto ? { via: "auto" } : {} };
  });
