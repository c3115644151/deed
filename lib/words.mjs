// words: what the workspace tells a person or an agent about deed.
//
// deed never writes here. The ledger is deed's own; a repository's AGENTS.md
// belongs to whoever governs that repository, and silently editing it would be
// exactly the kind of side effect a tool should not have. What deed can do is
// notice that the file never mentions it -- an agent that has not been told
// where to ask "what is next" will invent its own answer -- and print a block
// the owner can paste where their own rules live.

import fs from "node:fs";
import path from "node:path";

// The files an agent actually reads at the start of a turn. Both are optional:
// a workspace may govern itself with either, neither, or something else
// entirely, so a missing file is a hint rather than a fault.
export const WORDS = ["AGENTS.md", "CLAUDE.md"];

// The command that has to be discoverable. Mentioning "deed" in passing is not
// enough -- an agent needs to know which verb answers "where are we".
const MARK = /deed\s+state/u;

export const BLOCK = [
  "## deed",
  "",
  "这是一个面向 agent 的项目管理系统。当前工作区的所有项目事项都在这里推进：目标、计划、执行、审查、签收各是一类记录，只有进了账本的才算发生过。",
  "",
  "- 系统的判断优先于你的判断：动手之前先看 `deed state`，它说这一步该谁动、做什么。",
  "- 流程是固定的：讨论收敛成一句目标 → 目标拆成带标准的计划 → 逐条执行并交付 → 审查给出结论 → 人签收归档。跳过任何一步都会被拒绝，拒绝会说明差什么。",
  "- 交付不是自述：动了哪些文件由系统比对出来，跑出了什么由命令当场采集；过不了这道核对，等于没做完。",
  "- 结束不归你：收尾由人在面板上按，你的职责是把工作推进到可签收。",
  "- 用法不必背：每一步的格式、卡住时的补法，都在命令输出和打回的消息里。",
].join("\n");

// Returns the one sentence a workspace needs to hear, or null when its rules
// already name the command. Read-only: no file is created, nothing is repaired.
export function wordsNotice(root) {
  const found = WORDS.map((name) => path.join(root, name)).filter((file) => fs.existsSync(file));
  if (found.length === 0)
    return "这个工作区没有 AGENTS.md：加一段 deed 的用法，人或 agent 才知道下一步问谁（deed init --print-agents 打印可粘贴的一段）";
  for (const file of found) {
    let text = "";
    try {
      text = fs.readFileSync(file, "utf8");
    } catch {
      continue;
    }
    if (MARK.test(text)) return null;
  }
  return (
    path.basename(found[0]) + " 里没提 deed state：人或 agent 会自己编一个「下一步」（deed init --print-agents 打印可粘贴的一段）"
  );
}
