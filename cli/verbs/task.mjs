// task：条目的写操作。命令面是主入口，`tasks.md` 是同步出来的视图（第 60 版起）。
//
// 为什么要有它：从前条目只能靠「手改清单 + submit 一次记账」写进去——那要求读者先学会一份
// 文件格式（方框、标准：、交付：、## 段、来自：），而 agent 的强项不是记格式，是敲命令。
// 视图仍然保留（人要看全文、脚本要按行改），所以两条路都成立，但只有这一条是**入口**：
//   deed task add "标题" --criteria '期望：npm test => 129 pass' [--background "…"] [--from 第 3 轮]
//   deed task done T3 --claim "跑了什么、结果几比几" [--run "…"] [--expect-exit 0]
//   deed task criteria T3 --criteria "…" --why "为什么改"（标题同理：task title）
//   deed task reorder T3 1（同段里的先后；也可 --before T5）
//   deed task show T3（只读：状态、标准、领走、交付、下一步；--json 给机器读）
//   deed task undo T3 --why "为什么撤回"   /   deed task defer T3 --why "…"   /   deed task drop T3 --why "…"
// 它们落的是同一批事件（task.add / task.done / task.undo …），记完立刻按账本重画清单：
// 手改清单仍然可以，但改完那一次 submit 只是把文件与账本对齐——不再是唯一的写法。
//
// 一个动作一个模块（cli/verbs/task/*.mjs）：这个文件只做分派。七支挤在一处时（54 个分支），
// 读的人要在一屏里跨七个动作找自己那一支；拆开之后每一支只答一个问题，加一支也不用改别人。
import { fail, parse, guard, load, targetSession } from "../session.mjs";
import add from "./task/add.mjs";
import done from "./task/done.mjs";
import edit from "./task/edits.mjs";
import move from "./task/moves.mjs";
import reorder from "./task/order.mjs";
import show from "./task/show.mjs";

const ROWS = {
  add,
  done,
  undo: (ctx) => move(ctx, "undo"),
  defer: (ctx) => move(ctx, "defer"),
  drop: (ctx) => move(ctx, "drop"),
  criteria: (ctx) => edit(ctx, "criteria"),
  title: (ctx) => edit(ctx, "title"),
  reorder,
  show,
  list: show,
};

const USABLE = "add / done / undo / defer / drop / criteria / title / reorder / show";
const EXAMPLE = '照这样写：deed task add "标题" --criteria "期望：npm test => 12 pass"';

export default function task(argv) {
  const { flags, words } = parse(argv, "task");
  const what = String(words[0] ?? "").trim();
  guard(() => {
    const { doc: before } = load();
    const one = targetSession(before, flags);
    if (!one) fail("这个工作区还没有聚焦的档案：deed open --goal \"…\" 开一份");
    if (!what) fail("要指定做什么：deed task " + USABLE);
    // list 只在没给号时才算「列这一段」：给了号就是看那一条。
    const row = what === "list" && words[1] ? null : ROWS[what] ?? null;
    if (!row) fail("没有这个动作：task " + what + " —— 能用的是 " + USABLE + "。" + EXAMPLE);
    row({ flags, words, before, one });
  });
}