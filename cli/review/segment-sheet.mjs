// cli/review/segment-sheet.mjs
// 出段清单只在面板上按：审查必须经过人同意，agent 与系统都不擅自启动。
//
// 这一条拒绝没有开关能绕过，所以「要不要审、还有没有没交付的、手上那份还在不在」
// 这些问题在命令行这条路上一句也走不到——它们只属于面板那一格（core/policy/gates 的 review）。
// 从前这里接着写了 24 行不可达的判断，读的人以为命令行也能出清单。
import { decided, refuse } from "./refusal.mjs";

export const segmentSheetPlan = ({ seg }) =>
  decided(() =>
    refuse(
      "出这一段清单这件事只在面板上按：审查必须经过你同意（agent 或系统都不擅自启动）——" +
        "打开 deed panel，等「开始审查 · " + seg.id + "」那个按钮亮起来按下去",
    ),
  );
