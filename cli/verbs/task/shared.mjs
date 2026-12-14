// cli/verbs/task/shared.mjs：条目那七个动作共用的一小截——重画清单、新条目落哪一段、交付回执那一句。
//
// 一个动作一个模块：add / done（+ measure）/ moves（undo·defer·drop）/ edits（criteria·title）/ order / show。
// 从前它们挤在 cli/verbs/task.mjs 一个文件里（54 个分支），读的人要在一屏里跨七个动作找自己那一支。
import fs from "node:fs";

import { takingSegment } from "../../../core/policy/segment.mjs";
import { ensureSessionDirs, tasksOf } from "../../../lib/session-dir.mjs";
import { ROOT, fail } from "../../session.mjs";
import { draft as planDraft } from "../../../core/mechanisms/executors/plan.mjs";

// 记完之后按账本重画清单：文件是视图，这里保证它与账本同一刻。
export const redraw = (one) => {
  ensureSessionDirs(ROOT, one);
  fs.writeFileSync(tasksOf(ROOT, one), planDraft(one) + "\n", "utf8");
};

// 新条目的段落由 core 判（同 submit：还在接收交付的那一段，或者新开一段）。
export const openFor = (doc, one) => {
  const taking = takingSegment(one);
  if (taking) return taking.id;
  const open = one.segments.filter((seg) => seg.closedAt == null);
  if (open.length > 0) return open[open.length - 1].id;
  // 一段都没有：这一条就是第一段（与 submit 开段同一个规则：段号在记账那一刻由账本发）。
  return null;
};

// 交付回执那一句：改动太多时只说个数，逐行交给 deed diff。
// 三种零要说清是哪一种：一个字节没动 / 动的都是别人已经交过的 /（有改动就点名）。
export const said = (id, raw, changed) => {
  if (raw.length === 0) return "没有改动字节";
  if (changed.length === 0) return "这批改动已经被同段的别的条目交付过（这条没有自己的改动）";
  if (changed.length > 5) return "改了 " + changed.length + " 个文件（deed diff " + id + " 看逐行）";
  return changed.join("、") + "（deed diff " + id + " 看逐行）";
};
// 交付之前先看这一条此刻是什么：不是未做就不该往下走，而每一句拒绝都要给出下一步。
// （submit 那条路上这些情况由清单与段的口先拦，这里让命令路说同一件事。）
export const refuseUnlessTodo = (task) => {
  if (task.status === "todo") return;
  const id = task.id;
  if (task.status === "done" || task.status === "accepted")
    fail(
      id + " 已经交过了（" + task.status + "）：要改就 deed task undo " + id + " --why \"为什么撤回\" 撤回那一条交付；" +
        "要看它当时动了什么：deed diff " + id,
    );
  if (task.status === "deferred")
    fail(
      id + " 这一次不做（延后）：要接着做，先 deed task undo " + id + " --why \"为什么收回\"，再交付；" +
        "确定不做：deed task drop " + id + " --why \"为什么\"",
    );
  fail(id + " 已经放弃了（dropped）：要接着做就开一条新的——deed task add \"标题\" --criteria '期望：…'");
};
