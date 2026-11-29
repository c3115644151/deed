// cli/review/segment-sheet.mjs
// 段清单出不出：只在面板上按得动、这一段要不要审、还有没有没交付的、
// 手上那份还在不在、它写的那几条在出门之后动没动。
//
// 纯的：不读盘、不写盘、不印话。文件在不在由调用者传进来的 probe 回答。

import { tasksIn } from "../../core/policy/task.mjs";
import { lastBrief, sheetHolds } from "../../core/policy/review/brief.mjs";
import { needsReview } from "../../core/policy/review/gate.mjs";
import { decided, refuse } from "./refusal.mjs";

export const segmentSheetPlan = ({ flags, session, config, seg, probe }) =>
  decided(() => {
    // 出清单这件事只在面板上按：审查必须经过人同意，agent 与系统都不擅自启动。
    // 这条拒绝没有开关能绕过：面板按下时由面板自己写那一行（by:user, via:panel），
    // 命令行这条路一律不走——一个能被 agent 敲出来的开关，不是"经过人同意"。
    refuse(
      "出这一段清单这件事只在面板上按：审查必须经过你同意（agent 或系统都不擅自启动）——" +
        "打开 deed panel，等「开始审查 · " + seg.id + "」那个按钮亮起来按下去",
    );
    // 审查设置说这一段不用审（改动全落在免审路径）：不出清单。出了一份没人需要的卷子，
    // 账本上就多一条「等着人回答的清单」，而这一段正确的结局是关闭。
    if (!needsReview(config, session, seg)) return { mode: "segment-no-review", segment: seg.id };
    // 清单写的是"这些条目、这些交付记录"。还有条目没交，清单就是一份没人能答的卷子。
    const pending = tasksIn(session, seg).filter((task) => task.status === "todo");
    if (pending.length > 0)
      refuse("段 " + seg.id + " 还有没交付的（" + pending.map((task) => task.id).join("、") + "）：清单等交付完再出");
    // 出清单只在面板上按（人同意过才开审）：命令行这条路不再有「不是人敲的」这种说法。
  const extra = {};
    const handed = lastBrief(session, seg.id);
    const answered = handed && session.reviews.some((rv) => rv.brief === handed.brief);
    if (handed && !answered) {
      // 内容是否被改过不看指纹：审查期间不许改这一段由冻结管，改文件这件事发生在
      // 冻结之后就是一次新的交付，账本上看得到。
      const intact = probe.exists(handed.brief) && (!handed.guide || probe.exists(handed.guide));
      // 清单写的是它发出那一刻的条目与交付记录。之后这一段又动了，这份清单就不再说
      // 这一段现在的事——换一份，别让人审旧内容。
      const stale = !sheetHolds(session, seg);
      if (intact && stale)
        return { mode: "segment-sheet", notice: "stale", previous: handed.brief, seg, segment: seg.id, extra };
      if (intact) return { mode: "segment-reuse", brief: handed.brief, segment: seg.id };
      return { mode: "segment-sheet", notice: "missing", previous: handed.brief, seg, segment: seg.id, extra };
    }
    return { mode: "segment-sheet", notice: "none", seg, segment: seg.id, extra };
  });
