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
  "## 治理",
  "- 用户每说一轮先 `deed say \"…\"`：said 是位置参数（没有位置参数时读 stdin），没有 `--who`——轮次只有人开口的那一轮，我自己的进展写进交付记录（`deed submit`）或结论（`deed review`）。档案（一份会话）由 `deed open` 开出来、`deed focus S0x` 换一份；写动作只落在焦点那份上，签收只是归档、还能指回来接着用。装了宿主插件的工作区由钩子代交两边原文——你说的走 `deed say`，我说的走 `deed reply`，都带 `--from <谁>:<会话>:<消息号>`；agent 不必转述。",
  "- 要做什么先 `deed plan`：这一期的清单在 `.deed/sessions/<档案>/execute/tasks.md`（只有还要动手的那几段；写法印在文件头部）。在文件里加条目、写标准、勾上、划掉，改完 `deed submit` 一次记账；整批原子——有一行不合格，一个字都不落。记账之后清单按账本重画一遍。清单里可以写好几节 `## 段`：一节就是一个段，空标题的那一节 submit 时领号、排在后面；只有收活的那一段能交付，前一段判过它才接过活。",
  "- 清单上的写法：`- ? 标题` + 一行 `  标准：` = 新条目（submit 领号）；`- [x] T1 标题` + 一行 `  交付：跑了什么、结果几比几` = 交付；把它改回 `- [ ]` + `  理由：` = 撤回最后那条交付；`~~ T3 标题` + `  理由：` = 放弃；把它写回当前段那一节 + `  理由：` = 撤回一条「改到下一段」；`  延后：什么时候` = 延后；`  改到下一段：原因` = 这条没做的落到下一段（清单里排好的那一节；没排就先加一节，否则会被拒）。交过、判过、延后、放弃的条目在草稿上折成一行（号印着）：要撤回或重交，就按那一行补一行 `- [ ] T1` 再加一行 `  理由：`——标题与标准由账本说，不必抄。说错了话就把勾去掉，别把话说圆。",
  "- 清单上已有的条目改了标题或标准会被整批拒：还没有 amend，改就是开一条新条目，旧的留着。新条目不能在同一次里勾上交：任务要先记账，做完再勾。",
  "- 讨论里说的话由 `deed say` 与钩子记成原文，不靠 agent 复述；讨论的产物是速记（`discuss/notes.md`）、可选计划文档（`discuss/plan.md`）与目标那句；`deed brief` 报这一份档案叫什么、要做成什么、说了几轮。",
  "- 清单条目写一行「来自：第 1 轮」时，`deed submit` 会核对那一轮真的在账本里；旧账本里记过的 D／O／R 号照读。",
  "- `deed state` 只说下一步是谁；照着做，不要自己另排优先级。",
  "- 这一期要做成什么，写在清单第一行（`# 这一期要做成什么` 下面那一句），`deed submit` 记账；可以改，旧的那句留在历史里。签收拿它当尺子。",
  "- 要审的段：`deed review --segment S0x.N` 出清单（审什么）、角色包（怎么审）与结论文件（`.deed/sessions/<档案>/accept/<段>-<时间戳>-answer.md`，改这一份），记一条 `review.brief`；结论要求这一段已经全部交付（还有未做的会被拒）。",
  "- 只有发出去过的清单才能被回答：没发过清单就 `--submit` 会被拒；清单、角色包或结论文件丢了，结论也落不下来（`deed review --segment S0x.N` 另出一份，旧的那条记录留着）。",
  "- 结论回答的是发出去那一份清单、角色包与结论文件：账本记的是这三份文件的路径，不是它们的指纹。",
  "- 交付记录只记路径（git 两个检查点之间的差算出来），只为「这条活动了哪些文件」与「同一份字节不跑第二遍」；它不是门，谁改了那些文件由下一次交付说清。",
  "- 审查是写文件：在那份 `-answer.md` 里写 `结论：通过`／`结论：不通过`／`结论：跳过`，每条标准在行尾补「达成／没达成：为什么／看不出：缺什么」，再跑 `deed review --submit`。通过要求每条达成；不通过要求至少一条没达成——那几条就是退回重做的；跳过与不通过都要在「为什么」里写一句。结论不锁任何东西：段由「这一段还有没有活挂着」自己关，签收也不等它。清单每份都列全部条目：判过的也列出来，改没改过由审查者当场看。",
  "- 清单发出去、还没人回答的这段时间，冻的是那份清单里列的条目：它们的交付与撤回不收，别的条目照收（新的一条进下一份清单）；记轮次、记要点、放弃、改到下一段照旧。要改清单里那几条，先撤回这份清单：`deed review --segment S0x.N --withdraw --why 「为什么」`。",
  "- 审查是可选的工具：跳过也要写一句为什么。签收问的是「各段关了没有、每条有没有下落」，审查不参与——没结论的段签收屏上会列出来。",
  "- 人只在面板上出手：在验收屏写下原话按「签收这一期」（`deed sign` 在命令行上只回一句「去面板上按」，不记账——账本要读得出是人按的：`by` 与 `via: panel`）。审查的结论不归你改：判错了由审查机制自己回答。",
  "- 段不用谁封：最后一条活有了着落（交付或放弃），这一段自己就关上；审查没有结论也不挡它。`sign` 在命令行上只回一句「去面板上按」，不记账。",
  "- 人的动作只在面板上：签收、议题成立与锁定出口都只能由你在页面上按，命令行不提供这几条路。agent 的命令不需要自报名字——账本按通道记：命令写的行是 agent 做的，面板按的行是你按的。这也意味着别替人点，点不下去就说清卡在哪。",
  "- 在清单里勾上时不用挑文件：`submit` 用 git 的两个检查点现算碰了哪些路径，不另扫工作区。没记下文件的交付仍在账本里，但会挡住要审段的放行。",
  "- 交付记录里的数字要在你要交的那份字节上跑出来：`deed submit --run <命令>` 真跑一遍，条数由工具采进账本，记录里那一对数字与它不一致整批拒。说得出现象的配一行 `期望：<命令> => 要看到的话`，记账前真跑；跑不出来就是假记录；两样都没配的，清单上标成「只是说法」，不算可核的事实。记账那一刻它会当场说这条是 `可复核` 还是 `只是说法`；清单有几处说不通时先 `deed submit --check`——一次把那几条印全，账本不动、命令不跑，省掉改一条再来一条。",
  "- 这个工作区是不是项目，说一句就算：`deed project --shape software --layers \"core:,lib:core\" --background \"是什么、为谁、不做什么\"`；没声明就是工作区模式，三种状态照常。`deed check` 看通过几条（只读，不挡任何动作）。",
  "- 查：`deed check --ledger`（账本能否重放）、`deed check --gates`（跑配置里的门）、面板（`deed panel` 手动起一格，默认不随命令起；要跟着命令走就显式 `DEED_PANEL=1`）。",
  "任务三样：标题用一句人话说清要做成什么、标准写怎么算做完、依据点回是哪一轮；标题看不懂用 task.title 改正，标准引用的命令已经删掉时用 task.criteria 改正并写理由，其余时候标准不改（做法变了就新开一条）。",
  "重审只判变了的那几条：判过的、之后没动过的，清单上只留一行「上次 met」，不必重判；一段最多 20 条——只在这一段还没出过清单时算数，出过之后照收。",
  "没有落进账本的动作不算发生过；状态是推出来的，不用手写。",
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
