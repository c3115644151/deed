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
  "这个工作区用 deed 推进工作：目标、条目、交付、审查结论、签收各是一类记录，只有进了 `.deed/` 账本的才算发生过。",
  "定位、每一步的命令、清单与标准的写法在 `deed` 技能里——遇到不确定的格式先加载它。",
  "",
  "- 每一步先跑 `deed state`——空手敲 `deed` 印的是同一屏——照它说的那一步做，做完再跑一次：下一步是算出来的，不凭记忆排。",
  "- 顺序也是算出来的：先讨论（目标句、速记、计划文档），再执行（清单与条目），最后验收（由人签收）；没有目标句就开不了段。审查结论可以要也可以不要，它不挡签收。",
  "- 条目由命令写进账本，清单 `.deed/sessions/<档案>/execute/tasks.md` 是账本同步出来的视图：改了文件不改账本就不算发生过。要敲命令时 `deed state` 会把当下那一条印出来。",
  "- 交付要指得出当场能核的东西：动了哪些文件由系统量出来（先 commit，量的是两次提交之间的差）；有命令就当场跑一遍，退出码与几比几写进交付。只剩一句话的交付，交的那一刻会直说「只是说法」。",
  "- 一次只交一条。被拒的消息逐条报全（第几行 · 哪一条 · 为什么），照它改完再交。",
  "- 签收不归你：你把工作推进到可签收，剩下的由人在面板上按。",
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
