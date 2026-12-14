# 这份代码由哪些文件组成

每一行由文件自己的首行注释生成（deed map --write）。改文件时改那句注释，地图跟着变。
有文件没有首句的，在下面标出来——地图上不写它回答什么，读的人就得自己读一遍。

| 文件 | 它回答什么 |
| --- | --- |
| `adapters/dsh/index.js` | deed 的 DSH 适配器：把客户端里真实发生的事交回工作区的账本。 |
| `adapters/dsh/prompt.mjs` | adapters/dsh/prompt：要交给审查者的那几行字，以及 --due 答案里那三个小问题的解析方式。 |
| `adapters/dsh/spawn.mjs` | adapters/dsh/spawn：起一个审查者。三个构建的 API 名字不一样，这里按能力挑，挑不到就换下一个。 |
| `adapters/dsh/verdicts.mjs` | （没有首句：补一句它回答什么） |
| `board/gate/review-start.mjs` | board/gate/review-start：面板上「开始审查」那一下——出一份段审清单。 |
| `board/gate/shared.mjs` | board/gate/shared：六个闸共用的四件小事——重放、认期、递清单、拒人。 |
| `board/gate/sign.mjs` | board/gate/sign：面板上签收那一下——一个人为一整期签下的那句话。 |
| `board/gates.mjs` | 人只在面板上出手：命令行那条路关掉了，因为「人按的」与「程序跑的」必须在账本上分得开： |
| `board/hub.mjs` | board/hub: 一个 HTTP 进程，多个 deed 工作区。每个 /p/<id>/ 仍是那个工作区自己的读取方式； |
| `board/pulse/app.js` | 脉冲仪表 v2 — 一个屏幕一个问题。账本是唯一事实源，这里只做投影。 |
| `board/pulse/model.mjs` | board/pulse/model: 账本重放的投影，摆成脉冲仪表要的那一份形状。 |
| `board/render/hub.mjs` | board/render/hub：一个端口的项目入口。它只列入口与各项目的最新状态， |
| `board/render/parts.mjs` | parts: 一页 HTML 里那些不带判断的小件——转义、时区、标记、命令按钮、屏头、 |
| `board/routes/events.mjs` | board/routes/events：GET /events —— 一条 SSE，账本一动就说一句。 |
| `board/routes/gate.mjs` | board/routes/gate：POST /gate —— 面板唯一收的写入口。 |
| `board/routes/meta.mjs` | board/routes/meta：GET /__deed —— 这个进程是谁（路径、pid、端口、代码指纹）。 |
| `board/routes/pulse.mjs` | board/routes/pulse：脉冲仪表——原型那一页，接的是这个工作区自己的账本。 |
| `board/routes/retire.mjs` | board/routes/retire：POST /__deed/retire —— 让位。这个号要给新代码用了。,// 谁都不是杀手：面板自己收摊，端口随之放开。 |
| `board/routes/shared.mjs` | board/routes/shared：几条路共用的事——重放、账本读不动时怎么说、这台机器的时区与代码指纹。 |
| `board/routes/state.mjs` | board/routes/state：GET /state —— 这一屏的机器可读版（页面画的东西，同一套判断）。 |
| `board/serve.mjs` | serve: the same page, live. GET only, one port, no writes, no build step. |
| `cli/command.mjs` | cli/command.mjs：一条命令的样子只写一次。 |
| `cli/deed.mjs` | !/usr/bin/env node |
| `cli/hub.mjs` | cli/hub：一个端口的项目入口。管理进程的那几件事与 cli/panel 同形， |
| `cli/init/config.mjs` | cli/init/config: 这一次 init 要收下的设置是哪一份——没写的开关沿用磁盘草稿或账本上的值。 |
| `cli/init/git.mjs` | cli/init/git.mjs：这个工作区有没有自己的仓库。 |
| `cli/init/neighbors.mjs` | cli/init/neighbors.mjs：这个目录里已经有的规范——摊开给人看，逐条说 deed 不重复管哪一件。 |
| `cli/ledger.mjs` | （没有首句：补一句它回答什么） |
| `cli/panel.mjs` | panel: 面板——手动一按就起一格；没有自动跟随，也没有随命令拉起的常驻页面。 |
| `cli/pins.mjs` | 一条交付指着哪些路径：它碰过的那些、此刻还是普通文件的。 |
| `cli/project/shape.mjs` | cli/project/shape：项目声明里那三格的写法——分层、子路径的类、项目区。 |
| `cli/review/answer.mjs` | cli/review/answer.mjs |
| `cli/review/answer/blocks.mjs` | cli/review/answer/blocks.mjs：逐行走一遍结论文件——认标题、跳注释、把行分进头／每条的判定／补充／为什么。 |
| `cli/review/answer/row.mjs` | cli/review/answer/row.mjs：一行判断怎么读——把「- T<号> 标题 达成／没达成：为什么／看不出：缺什么」拆成一条。 |
| `cli/review/rebut.mjs` | cli/review/rebut: 执行者对着一条判定写一句解释。 |
| `cli/review/refusal.mjs` | cli/review/refusal.mjs |
| `cli/review/report.mjs` | cli/review/report.mjs：结论落定后印给人看的那几句——通过、不通过、跳过，各一段。 |
| `cli/review/route.mjs` | cli/review/route.mjs |
| `cli/review/segment-door.mjs` | cli/review/segment-door.mjs |
| `cli/review/segment-sheet.mjs` | cli/review/segment-sheet.mjs |
| `cli/review/submit.mjs` | cli/review/submit.mjs |
| `cli/review/submit/check.mjs` | cli/review/submit/check.mjs：读结论文件、解析、逐条对账，把问题拼成一句人话（整批拒）。 |
| `cli/review/submit/find.mjs` | cli/review/submit/find.mjs：--submit 先找对象——哪一段、哪一份清单，多段时把候选列出来拒绝。 |
| `cli/review/withdraw.mjs` | cli/review/withdraw.mjs |
| `cli/say/source.mjs` | cli/say/source: 这一轮的原话从哪来——位置参数、stdin，或宿主交来的 --from。 |
| `cli/session.mjs` | The command surface. Every verb appends an event; none of them edit state |
| `cli/session/base.mjs` | cli/session/base.mjs：所有 cli 模块都要用的四样——工作目录、比较两行是否同一份、时刻、拒绝一句话。 |
| `cli/session/claim.mjs` | cli/session/claim.mjs：worker 身份与领取范围的两句入口。 |
| `cli/session/look.mjs` | cli/session/look.mjs：命令层要的几个小查询——这一期是谁、下一个号是什么、一句话怎么拆、命令面长什么样。 |
| `cli/session/loose.mjs` | cli/session/loose.mjs：这一屏上那句「不属于任何条目」。 |
| `cli/session/machine.mjs` | machine: `deed state --json` 的那一面——同一份判断的机器可读格式。 |
| `cli/session/parse.mjs` | （没有首句：补一句它回答什么） |
| `cli/session/report.mjs` | （没有首句：补一句它回答什么） |
| `cli/session/segments.mjs` | cli/session/segments.mjs：状态里「这一段现在是什么样」那一屏——要动的活、判定未通过的原话、结论。 |
| `cli/session/state.mjs` | （没有首句：补一句它回答什么） |
| `cli/session/write.mjs` | （没有首句：补一句它回答什么） |
| `cli/spec.mjs` | 一个动词认哪些开关，只有这一处说。parse 拿它拒掉拼错的开关，帮助也拿它排版： |
| `cli/submit-body.mjs` | cli/submit-body.mjs |
| `cli/submit/after.mjs` | cli/submit/after.mjs：记完账之后要说与要核的那几件事。一条事件都没落成之前不说话。 |
| `cli/submit/checkpoint.mjs` | cli/submit/checkpoint.mjs：这一批记账之前，给工作区拍一次快照。 |
| `cli/submit/claims.mjs` | cli/submit/claims.mjs |
| `cli/submit/criterion.mjs` | cli/submit/criterion.mjs |
| `cli/submit/delivery.mjs` | cli/submit/delivery.mjs |
| `cli/submit/dry.mjs` | cli/submit/dry.mjs：--check 走的那一路——只看清单这一面落不落得下去， |
| `cli/submit/echo.mjs` | cli/submit/echo.mjs：一条事件落完之后该印的那一句话。 |
| `cli/submit/entries.mjs` | cli/submit/entries.mjs |
| `cli/submit/finish.mjs` | cli/submit/finish.mjs |
| `cli/submit/forfeit.mjs` | cli/submit/forfeit.mjs |
| `cli/submit/gate.mjs` | cli/submit/gate.mjs：--run 的命令自己报了红，就别记账——红了不能记成交，这是清单的门。 |
| `cli/submit/numbers.mjs` | cli/submit/numbers.mjs |
| `cli/submit/observed.mjs` | cli/submit/observed.mjs：--run 那一侧——同一条命令、同一份字节，上一次跑过的还算数。 |
| `cli/submit/prologue.mjs` | cli/submit/prologue.mjs |
| `cli/submit/redelivery.mjs` | cli/submit/redelivery.mjs |
| `cli/submit/refusal.mjs` | cli/submit/refusal.mjs |
| `cli/submit/run.mjs` | cli/submit/run.mjs：真跑一条命令，并把它的数读出来（--run 与「期望：」都走这里）。 |
| `cli/submit/say.mjs` | cli/submit/say.mjs：整批落不下去时，那一屏话。一句话一条，位置有就印位置。 |
| `cli/submit/standards.mjs` | cli/submit/standards.mjs |
| `cli/submit/subject.mjs` | cli/submit/subject.mjs |
| `cli/submit/withdrawal.mjs` | cli/submit/withdrawal.mjs |
| `cli/verbs/check.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/claim.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/delegate.mjs` | delegate: 把当前接收交付的那一段里的几条活交给一个 worker。 |
| `cli/verbs/deliver.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/diff.mjs` | cli/verbs/diff.mjs：一条条目到底动了什么——逐行，从 git 现取。 |
| `cli/verbs/goal.mjs` | goal: 会话的目标句——一句话，能被签收判成「过去了」。可改，每次改写留一笔。 |
| `cli/verbs/hub.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/init.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/map.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/mechanism.mjs` | mechanism: 看机制清单，或安装、启停、迁移一条。状态只写进账本（mechanism.change），不读磁盘投影。 |
| `cli/verbs/memo.mjs` | memo: 随手记一条，攒在 .deed/memo.md；做完手头这件再统一处置（D69）。 |
| `cli/verbs/open.mjs` | open: 开一份新档案，并把焦点移过去。 |
| `cli/verbs/panel.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/phase.mjs` | phase: 整体计划里的一个计划段。它只是容器：有编号、标题与依赖； |
| `cli/verbs/plan.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/project.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/projects.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/release.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/reply.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/review.mjs` | cli/verbs/review.mjs |
| `cli/verbs/roadmap.mjs` | roadmap: 整体计划——项目目标与计划段。期只在这条计划里工作；计划段是容器。 |
| `cli/verbs/say.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/serve.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/session.mjs` | 会话：档案库的概览，以及「给这一期起名字 / 换焦点」这两件事。 |
| `cli/verbs/settings.mjs` | settings: 这个工作区的开关——现在各是什么、改它敲哪条命令、改完落在哪里。 |
| `cli/verbs/sign.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/state.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/submit.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/task.mjs` | task：条目的写操作。命令面是主入口，`tasks.md` 是同步出来的视图（第 60 版起）。 |
| `core/checks/areas.mjs` | core/checks/areas.mjs：一条检查。 |
| `core/checks/background.mjs` | core/checks/background.mjs：一条检查。 |
| `core/checks/catalog.mjs` | checks/catalog: 体检项的分层与治理入口。 |
| `core/checks/duplicates.mjs` | core/checks/duplicates.mjs：一条检查。 |
| `core/checks/file-size.mjs` | core/checks/file-size.mjs：一条检查。 |
| `core/checks/free-names.mjs` | core/checks/free-names.mjs：一条检查。 |
| `core/checks/ignored.mjs` | core/checks/ignored.mjs：一条检查。 |
| `core/checks/registry.mjs` | core/checks/registry.mjs：一条检查。 |
| `core/checks/shape.mjs` | core/checks/shape.mjs：一条检查。 |
| `core/checks/shared.mjs` | core/checks/shared.mjs：体检层共用的事实表与阈值。 |
| `core/checks/state-owners.mjs` | core/checks/state-owners.mjs：一条检查。 |
| `core/checks/system-layers.mjs` | core/checks/system-layers.mjs：一条检查。 |
| `core/checks/trash.mjs` | core/checks/trash.mjs：一条检查。 |
| `core/checks/tree.mjs` | core/checks/tree.mjs：一条检查。 |
| `core/checks/workspace.mjs` | core/checks/workspace.mjs：一条检查。 |
| `core/digest.mjs` | （没有首句：补一句它回答什么） |
| `core/events/decide.mjs` | events/decide: 讨论的四格——一条事件，target 说落进哪一格。 |
| `core/events/index.mjs` | events: 账本里的一行能长什么样。定义、校验与含义版本在这里汇总； |
| `core/events/legacy.mjs` | events/legacy：只读。旧账本里还有这几种行，命令面已经不再产生它们。 |
| `core/events/mechanism.mjs` | events/mechanism: 一条机制被安装、启用、停用、迁移。它是一等事实，不是设置投影。 |
| `core/events/project.mjs` | events/project：工作区被声明成项目这一行的形状。 |
| `core/events/review-brief.mjs` | events/review-brief: 清单交出去——谁看、看哪一段、看的是哪一份；以及撤回来。 |
| `core/events/review-decision.mjs` | events/review-decision: 判决与推翻都只读——判决第 51 版起不再收（§17.3），推翻第 22 版起就不再收。 |
| `core/events/review-log.mjs` | events/review-log: 结论这一行本身——看的是哪一段、谁判的、判成什么、对着哪份清单。 |
| `core/events/review-rebut.mjs` | events/review-rebut: 执行者对着一条判定说清「为什么我是这样做的」。 |
| `core/events/review-results.mjs` | events/review-results: 一份结论按条落下的判定——每条标准一判、重做要点的放弃理由。 |
| `core/events/roadmap.mjs` | events/roadmap: 整体计划——项目目标与计划段。 |
| `core/events/segment.mjs` | events/segment: 段的排与开；judge.* 那两种结局只为旧账本留着——第 51 版起写者被拒（§17.3）。 |
| `core/events/session.mjs` | events/session: 一期怎么开、怎么结束；项目声明与审查设置的改动也在这里。 |
| `core/events/shape.mjs` | events/shape: 事件行的形状——含义版本表、写者版本、校验用的小工具。 |
| `core/events/talk.mjs` | events/talk: 谁说了什么。turn 是人开口的那一轮，reply 是我这一侧的原话，point 是从原文里挑出来的要点。 |
| `core/events/topic.mjs` | events/topic: 议题的三种行——创建、确认成立、确认出口。 |
| `core/events/work-bytes.mjs` | events/work-bytes: 交付带着哪些文件——一段路径清单，没有别的了。 |
| `core/events/work-claim.mjs` | events/work-claim: 一条活由哪个 worker 领走、什么时候放开。 |
| `core/events/work-done.mjs` | events/work-done: 交付这一行本身——谁交的、凭的什么、属于哪一批；以及撤回、延后、放弃。 |
| `core/events/work-entry.mjs` | events/work-entry: 一条活怎么写进来——加的什么、依据哪一句、标题与标准。 |
| `core/events/work-expects.mjs` | events/work-expects: 交付时它说会看到的那段话——命令原文与必须印出来的期望。 |
| `core/events/work-move.mjs` | events/work-move: 一条活怎么换位置——先后、改到下一段、把那一挪收回来。 |
| `core/events/work-run.mjs` | events/work-run: 交付时那条命令自己报了什么——命令原文、退出码、条数、指纹、时刻。 |
| `core/facts/ask-state.mjs` | facts/ask-state.mjs：一个问题的结句只从这里改。 |
| `core/facts/checkpoint.mjs` | core/facts/checkpoint.mjs：一条条目的范围落在哪两个点上。 |
| `core/facts/claim.mjs` | facts/claim: 条目在同一份档案里被哪个 worker 领走，允许动哪些路径。 |
| `core/facts/decide-state.mjs` | facts/decide-state: 讨论的四个格——主线、已定、未定、已否。 |
| `core/facts/errors.mjs` | facts/errors: 重放遇到「这一行会让文档变成不可能的样子」时，唯一的那一句「不许」。 |
| `core/facts/lookup.mjs` | facts/lookup: 按号取一条，取不到就说清哪一刻没有——两种条目共用这一处， |
| `core/facts/paths.mjs` | facts/paths: 路径与通配符的比较——把"这一条改动落在要不要审的路径上"变成一次干净的匹配。 |
| `core/facts/review-state.mjs` | facts/review-state.mjs：一份审查结论（review.log 那一行）被作废的痕迹只从这里改。 |
| `core/facts/review.mjs` | facts/review: 一次审查此刻"在等谁"——清单交出去了在等结论。结论落下之后不锁任何东西。 |
| `core/facts/roadmap.mjs` | facts/roadmap: 跨期的整体计划——项目目标、计划段，以及计划段之间怎么接。 |
| `core/facts/segment-state.mjs` | facts/segment-state.mjs：一段的结论与判决只从这里改。 |
| `core/facts/segment.mjs` | facts/segment: 段的事实——哪一段在接收交付、这一段还收不收新条目、活都着落了没有。 |
| `core/facts/session-of.mjs` | facts/session-of: 一行落在哪一期——点名的那期还活着没有；没有点名时交给 session-open。 |
| `core/facts/session-open.mjs` | facts/session-open: 一行没有点名会话时落在哪一份档案。 |
| `core/facts/session-state.mjs` | facts/session-state.mjs：一期的目的、标题、结束与签收只从这里改。 |
| `core/facts/session.mjs` | facts/session: 一期（session）里的事实——谁开了它、它的原文、它手上有什么。 |
| `core/facts/sheet.mjs` | facts/sheet: 这一条在不在当前那份清单上——在审的那一份。 |
| `core/facts/task-state.mjs` | facts/task-state.mjs：一条条目的状态只从这里改。 |
| `core/facts/task.mjs` | facts/task: 条目（task）的事实——它在哪一段、动过没有、上一次判定是什么。 |
| `core/facts/topic-state.mjs` | facts/topic-state.mjs：议题与要点的状态只从这里改。 |
| `core/facts/turns.mjs` | facts/turns: 轮次——只有人开口的那一轮数进去；编号是给讨论里的引用一个锚点。 |
| `core/fold.mjs` | fold: 账本 -> 文档。纯的：同样的行永远得到同一份文档；这里没有时钟（时刻来自行本身）。 |
| `core/mechanisms/audit.mjs` | mechanisms/audit: 从事实层校验机制卡——字段、触发、兜底、依据，以及依赖图。 |
| `core/mechanisms/dispatch.mjs` | mechanisms/dispatch: 事件 → 机制。只做匹配，不执行；执行者拿到命中的机制再决定做什么。 |
| `core/mechanisms/execute.mjs` | mechanisms/execute: 事件命中卡之后，宿主按卡上的执行器跑一次。 |
| `core/mechanisms/executor.mjs` | mechanisms/executor: 机制卡携带的执行器。清单只声明；执行器由卡指向的模块提供。 |
| `core/mechanisms/executors/archive.mjs` | mechanisms/executors/archive: 签收/搁下之后，若 archive 开着，开一份无目标的新会话。 |
| `core/mechanisms/executors/checks.mjs` | mechanisms/executors/checks：体检机制的执行器。 |
| `core/mechanisms/executors/delivery.mjs` | mechanisms/executors/delivery: 一条交付真正动过的范围。量范围要用 git，端口由宿主给。 |
| `core/mechanisms/executors/plan.mjs` | mechanisms/executors/plan: the one file both sides edit. A person or an agent reads the draft, |
| `core/mechanisms/executors/prompt.mjs` | mechanisms/executors/prompt: 提示机制的执行器。事件决定该不该说、说哪一条；入口只负责递。 |
| `core/mechanisms/executors/review.mjs` | mechanisms/executors/review: 「现在该谁审、清单在哪」。宿主插件拿这一句决定起不起一个审查者， |
| `core/mechanisms/executors/session.mjs` | mechanisms/executors/session: 谁在推进、这一期是什么形态、目的与压力数。 |
| `core/mechanisms/executors/sign.mjs` | mechanisms/executors/sign：签收这一格——这一期该结的都结了，才轮到人说那句话。 |
| `core/mechanisms/graph.mjs` | mechanisms/graph: 机制声明图。节点是卡，边是 requires；启用与否只影响标记，不改图的形状。 |
| `core/mechanisms/host.mjs` | mechanisms/host: 插件宿主。它只做装配：谁在启用、按什么顺序、和谁抢同一个问题域或节点、缺了依赖怎么办。 |
| `core/mechanisms/nodes.mjs` | mechanisms/nodes: 动作节点的词表。卡上的 owns.nodes 只能从这里取；新增节点先入表。 |
| `core/mechanisms/ports.mjs` | mechanisms/ports: 能力端口的契约。执行器拿到的 `ports` 只能从这里取；实现放在 lib。 |
| `core/mechanisms/registry.mjs` | mechanisms/registry: 机制注册表。每条机制是一张 JSON 卡：它是哪一层、依赖谁、独占什么、怎么退化。 |
| `core/mechanisms/state.mjs` | mechanisms/state: 哪几条机制此刻是启用的。只从账本的 mechanism.change 事实读。 |
| `core/policy/claim.mjs` | policy/claim：领一条活之前，段有没有轮到它。任务包也必须守同一条边界。 |
| `core/policy/gate/queued.mjs` | policy/gate/queued：清单预排的段只记条目——前面那段判过、关闭之后它才接过活。 |
| `core/policy/gate/write.mjs` | policy/gate/write：一行要进账本之前，先过这扇门。 |
| `core/policy/gates.mjs` | policy/gates：人该在哪儿出手——哪一格开着、为什么关着。 |
| `core/policy/gates/review.mjs` | policy/gates/review：开始审查这一格——有一段有可判的东西、手上没有一份在判，才由人按下。 |
| `core/policy/gates/shared.mjs` | policy/gates/shared：这一层共用的两件小事——哪一期、这一期叫什么。 |
| `core/policy/phrase/fail.mjs` | policy/phrase/fail: 不合格仍在账本上那几句——点名阻塞、清单在身上、账本上已经没有可结的。 |
| `core/policy/phrase/index.mjs` | policy/phrase: 每种状态那段人话的表。这里只查表，不判——判断全在 step/（它一个字也不读）。 |
| `core/policy/phrase/outcome-review.mjs` | policy/phrase/outcome-review：一段审查结论该怎么念。 |
| `core/policy/phrase/outcome.mjs` | policy/phrase/outcome：一条已经落进账本的结论，该怎么说给作者听。 |
| `core/policy/phrase/review.mjs` | policy/phrase/review: 段审那几句——清单在身上、还没有结论、清单旧了要另出一份。 |
| `core/policy/phrase/roadmap.mjs` | policy/phrase/roadmap: 整体计划还没有可以继续的期时，下一步的几句话。 |
| `core/policy/phrase/segment.mjs` | policy/phrase/segment: 段上那几句人话——签收、交付、补文件、在审。 |
| `core/policy/phrase/start.mjs` | policy/phrase/start: 还没有聚焦的档案 / 还没有段。两句都是「先写进账本」，不是「先想清楚」。 |
| `core/policy/review/brief.mjs` | policy/review/brief: 审查者已发出的那份清单是哪一份、还新不新鲜。 |
| `core/policy/review/drift.mjs` | policy/review/drift: 账本里的设置与磁盘上写的是不是同一回事。 |
| `core/policy/review/due-segment.mjs` | policy/review/due-segment: 段审该不该开始——已发出的那份还没人回答就先落它，否则问 target 该审哪一段， |
| `core/policy/review/due-sheet.mjs` | policy/review/due-sheet: 这一段的清单发不发——已发出的那份还算数就写结论，否则另出一份。 |
| `core/policy/review/gate.mjs` | policy/review/gate: 这一段该不该审、此刻有没有可判的东西。审查能不能开始只有这里说得算。 |
| `core/policy/review/hand.mjs` | policy/review/hand: 该谁审的那只手叫什么名字。 |
| `core/policy/review/settled-result.mjs` | policy/review/settled-result：这一条上一次的判定还算不算数。 |
| `core/policy/review/shape.mjs` | policy/review/shape：一份结论的逐条判定立不立得住——只回答这一个问题。 |
| `core/policy/review/sheet-now.mjs` | policy/review/sheet-now: 这一段此刻能不能出一份新清单。 |
| `core/policy/review/standing.mjs` | policy/review/standing: 审查对这一段此刻的全部事实，一次算清。 |
| `core/policy/review/stands.mjs` | policy/review/stands: 这句结论能不能拿来给这一段写结论。 |
| `core/policy/review/state.mjs` | policy/review/state: 这一段现在处于哪种审查状态——结论记录在账本上、缺了、免审、没有可判的。 |
| `core/policy/review/target.mjs` | policy/review/target: 现在该审哪一段。 |
| `core/policy/review/unjudged.mjs` | policy/review/unjudged: 这一段有哪几条交付还没被任何一份记录在账本上结论判过。 |
| `core/policy/review/verdict.mjs` | policy/review/verdict: 这一段记录在账本上的结论是哪一份。被作废的不算，被后一份顶掉的也不算。 |
| `core/policy/review/wanted.mjs` | review/wanted: 这一段此刻在等什么——能不能判、还差什么（§17.3）。 |
| `core/policy/segment.mjs` | policy/segment: 段的推进——哪一段接收交付、哪一段在等、还能不能再收新条目。 |
| `core/policy/sign/blockers.mjs` | policy/sign/blockers: 签收这一下被哪几句话挡住。每一句由它自己那一格说，这里只按顺序排。 |
| `core/policy/sign/debt.mjs` | policy/sign/debt: 欠着但不当门的那几条——人看得见，系统不替人决定怎么处置。 |
| `core/policy/sign/exempt.mjs` | policy/sign/exempt: 没经过审查就结束的段。签收时要把它们摆出来，别让「跳过审查」变成没人知道。 |
| `core/policy/sign/notes.mjs` | policy/sign/notes：签收那一刻要说出来的几句话——不是拦，是让「这一次签收放过了什么」在眼前。 |
| `core/policy/sign/open-stop.mjs` | policy/sign/open-stop: 手上还开着的那一段为什么还不能封。 |
| `core/policy/sign/pin-stop.mjs` | policy/sign/pin-stop：这一步已经撤掉。 |
| `core/policy/sign/topic-stop.mjs` | policy/sign/topic-stop: 讨论域还等你按的那几下——议题没出口就不该变成条目。 |
| `core/policy/sign/work-stop.mjs` | policy/sign/work-stop: 开着的段之外还欠着的活——那是段级视角看不见的；段里的由这一段自己说。 |
| `core/policy/stage.mjs` | policy/stage: 这一段此刻是什么样——面板卡片、状态屏、清单上那句"还没轮到"，都从这里取。 |
| `core/policy/status.mjs` | policy/status: 一份档案现在是什么状态、在哪个阶段。两问都不读盘，只看重放出来的事实。 |
| `core/policy/step.mjs` | policy/step: 下一步是谁、做什么——判断在这里，人话在 phrase/。 |
| `core/policy/step/deliver.mjs` | policy/step/deliver: 还有没交付的条目——下一步是作者把这一条交出来。 |
| `core/policy/step/discuss.mjs` | policy/step/discuss: 开段之前先有目标句。讨论可以很短，但不能跳过。 |
| `core/policy/step/fail-brief.mjs` | policy/step/fail-brief: 已发出的那份清单是审查者的活：清单发出去、还没人回答，下一步是写结论。 |
| `core/policy/step/fail-closed.mjs` | policy/step/fail-closed: 没有阻塞的条目了——旧账本没点名 / 点名的放弃了 / 已经重新交付。 |
| `core/policy/step/fail-stuck.mjs` | policy/step/fail-stuck: 不合格阻塞还没重新交付的条目。延后不是放弃：说"先重新交付"才是实话。 |
| `core/policy/step/fail.mjs` | policy/step/fail: 不合格仍在账本上——先看有没有阻塞的条目，再看清单，最后看账本上还有什么可结。 |
| `core/policy/step/missing.mjs` | policy/step/missing：清单已发出、还没写结论——只有这一种给座位。 |
| `core/policy/step/named.mjs` | policy/step/named: 不合格点名的条目——按 id 从账本里找回那几条（找不到的就不是这一期的事）。 |
| `core/policy/step/opening.mjs` | policy/step/opening: 还没有段——范围说完就写第一条条目（deed task add），段跟着条目开出来。 |
| `core/policy/step/pin.mjs` | policy/step/pin：这一步已经撤掉。 |
| `core/policy/step/review.mjs` | policy/step/review: 段审这一段该轮到谁——清单在审查者手上，还是该出一份新的。 |
| `core/policy/step/roadmap.mjs` | policy/step/roadmap: 整体计划这一层什么时候占「下一步」。 |
| `core/policy/step/sign.mjs` | policy/step/sign: 段都关了——下一步把话交给签收的人；拦住他的是哪几句由 sign/ 说。 |
| `core/policy/task.mjs` | policy/task: 条目的查询与排序——这一期有哪些、各在什么状态、上一次交给了什么。 |
| `core/policy/verbs.mjs` | policy/verbs：每一步允许敲哪些动词——一张机读的分派表（第 60 版）。 |
| `core/replay/index.mjs` | replay: 把账本里的一行变成"文档现在是什么"。 |
| `core/replay/owners.mjs` | core/replay/owners.mjs：哪些字段只许哪几个模块写。 |
| `core/replay/reducers/brief.mjs` | review 域（一）：清单交出去、撤回。这里回答「卷子出门了没有」。 |
| `core/replay/reducers/claim.mjs` | work 域（四）：领一条活与放开一条活。会话只有一份，执行者可以有多个； |
| `core/replay/reducers/decide.mjs` | decide 域：讨论的四格。一条事件，target 说落进哪一格。 |
| `core/replay/reducers/delivery.mjs` | work 域（二）：交付与撤回。一条活从「没做」变成「做了」，以及延后、放弃这两种收尾。 |
| `core/replay/reducers/legacy.mjs` | legacy 域：只读。旧账本里还有这几种行，命令面已经不再产生它们。 |
| `core/replay/reducers/mechanism.mjs` | replay/reducers/mechanism: 机制状态只由机制事件推出来。纯的，不读盘。 |
| `core/replay/reducers/roadmap.mjs` | replay/roadmap: 整体计划的事实。纯重放：doc 与 ev 进，改 doc；不读盘、不看时钟。 |
| `core/replay/reducers/segment.mjs` | segment 域：段的开与关，以及旧账本里那两种结局（judge.pass / judge.rework）的判定规则。 |
| `core/replay/reducers/session.mjs` | session 域：一期怎么开、怎么结束；项目声明、审查设置、目的的改动也在这一域。 |
| `core/replay/reducers/talk.mjs` | talk 域：谁说了什么。原文两半（人说的 turn / 我说的 reply），以及从原文里挑出来的要点。 |
| `core/replay/reducers/topic-confirm.mjs` | topic 域（两次确认）：人先按成立（正文成文），再按出口（锁定之后才能变成条目）。 |
| `core/replay/reducers/topic-create.mjs` | topic 域（创建）：改正文或新建议题——议题号、替换哪一份正文、统合哪些要点。 |
| `core/replay/reducers/undo.mjs` | work 域（三）：撤回。一条活从「做完了」回到桌面——撤一条交付、撤一条放弃/延后、 |
| `core/replay/reducers/verdict.mjs` | review 域（二）：结论落下与被推翻。清单的发出与撤回在 brief.mjs。 |
| `core/replay/reducers/work-carry.mjs` | replay/work/carry: 把没做完的条目改到下一段——以及把它拿回来。 |
| `core/replay/reducers/work.mjs` | work 域（一）：条目怎么立、怎么改说法、怎么在段之间挪。 |
| `core/replay/verdict/apply.mjs` | replay/verdict/apply: 一份结论落下之后，这一段与被点名的条目变成什么样。 |
| `core/replay/verdict/check.mjs` | replay/verdict/check: 一份结论读不读得动——卷子上还有没有没交的、记录在账本上的是不是还阻塞、 |
| `core/replay/verdict/results.mjs` | replay/verdict/results: 逐条判定齐不齐——这一问的答案在 policy/review/shape，这里只按版本决定问不问。 |
| `core/stale.mjs` | stale: 机械判一条条目的标准是不是已经过期。 |
| `lib/brief.mjs` | （没有首句：补一句它回答什么） |
| `lib/checkpoint.mjs` | lib/checkpoint.mjs：两个时刻之间的改动范围——用 git 的对象来量，不自己算指纹。 |
| `lib/format.mjs` | 给人看的时间：账本里存 UTC，清单与终端里按本机时区显示。 |
| `lib/heartbeat.mjs` | 心跳：轮次是事实的容器。漏记一轮，这一轮做的事就挂不到"当时那句话"上—— |
| `lib/landed.mjs` | （没有首句：补一句它回答什么） |
| `lib/map.mjs` | lib/map.mjs：从代码里读出「这份代码由哪些文件组成、每个文件回答什么」。 |
| `lib/memo.mjs` | memo: 备忘录——装不进本会话的东西先记在这里，做完手头这件再统一处置。 |
| `lib/notices.mjs` | notices: 事件驱动的那几句提醒。不进账本、不挡任何动作、不做常驻横幅—— |
| `lib/panel.mjs` | （没有首句：补一句它回答什么） |
| `lib/ports.mjs` | ports: 能力端口的实现。执行器只拿到这个对象，不直接 import fs / git / proc / clock。 |
| `lib/proc.mjs` | proc: 起外部进程只有这一处。Windows 上不传 windowsHide 就每一条命令都闪一次黑窗—— |
| `lib/projects.mjs` | projects: 一个用户手上的多个 deed 工作区。这里只记「入口」，不记任何项目状态。 |
| `lib/record.mjs` | 一条要落进账本的行：先重放、再校验、最后追加一件事，写成一处。 |
| `lib/session-dir.mjs` | session-dir: 一份档案在盘上住在哪，以及它那几个文档的路径。 |
| `lib/store.mjs` | store: the ledger on disk. Append-only, one line per event, monthly files. |
| `lib/tmp.mjs` | lib/tmp.mjs：临时文件的唯一入口。谁要写临时件，都从这里拿目录。 |
| `lib/tree.mjs` | ---- 同形函数体：拆开之后，同一条逻辑被抄到第二处，靠它对账 ---- |
| `lib/version.mjs` | 版本：账本可能比手上的程序新。这不是猜想——每一行都记着两样东西： |
| `lib/words.mjs` | words: what the workspace tells a person or an agent about deed. |
| `scripts/deploy.mjs` | scripts/deploy.mjs: 把这份源码装成机器上那一份「使用层」的 deed。 |
| `scripts/test-clean.mjs` | test-clean：把跑测试留下的临时工作区收掉。 |
| `test/adapter-review.test.mjs` | 适配器的审查路：同一段复用同一个审查者，新的一份清单只发增量。 |
| `test/adapter-roadmap.test.mjs` | （没有首句：补一句它回答什么） |
| `test/adapter-verdicts.test.mjs` | 结论落进账本之后，得有人把作者叫回来：这条盯账本的线自己不能猜，也不能重播。 |
| `test/adapter-worker.test.mjs` | （没有首句：补一句它回答什么） |
| `test/board.test.mjs` | board.test：服务那一层。上一版整页渲染器删掉之后，这里只剩服务本身—— |
| `test/checks.test.mjs` | （没有首句：补一句它回答什么） |
| `test/claim.test.mjs` | （没有首句：补一句它回答什么） |
| `test/cli-due.test.mjs` | （没有首句：补一句它回答什么） |
| `test/cli-reuse.test.mjs` | T141：同一份字节上跑过的同一条命令不必再跑——账本记着那次跑站在哪一版字节上。 |
| `test/cli-review1.test.mjs` | （没有首句：补一句它回答什么） |
| `test/cli-review2.test.mjs` | （没有首句：补一句它回答什么） |
| `test/cli-rules1.test.mjs` | （没有首句：补一句它回答什么） |
| `test/cli-rules2.test.mjs` | （没有首句：补一句它回答什么） |
| `test/cli-state1.test.mjs` | （没有首句：补一句它回答什么） |
| `test/cli-state2.test.mjs` | （没有首句：补一句它回答什么） |
| `test/cli-work1.test.mjs` | （没有首句：补一句它回答什么） |
| `test/cli-work2.test.mjs` | （没有首句：补一句它回答什么） |
| `test/context.test.mjs` | （没有首句：补一句它回答什么） |
| `test/dependency-direction.test.mjs` | （没有首句：补一句它回答什么） |
| `test/discussion.test.mjs` | 讨论域：原文（turn）与议题（topic）。要点那一层撤掉了（它是习惯，不是门）； |
| `test/docs.test.mjs` | docs: the paste block in the README is the one the command prints. |
| `test/fold.test.mjs` | （没有首句：补一句它回答什么） |
| `test/govern.test.mjs` | （没有首句：补一句它回答什么） |
| `test/heartbeat.test.mjs` | （没有首句：补一句它回答什么） |
| `test/hub.test.mjs` | （没有首句：补一句它回答什么） |
| `test/mechanism-lifecycle.test.mjs` | （没有首句：补一句它回答什么） |
| `test/mechanism.test.mjs` | （没有首句：补一句它回答什么） |
| `test/pack.test.mjs` | （没有首句：补一句它回答什么） |
| `test/panel-contract.test.mjs` | 前后端对齐：模型给了什么，页面到底读了什么。 |
| `test/plan.test.mjs` | （没有首句：补一句它回答什么） |
| `test/pulse-slice.test.mjs` | pulse-port：脉冲仪表那一页接上了真实账本。这里验的是接线，不是样式： |
| `test/refusal.test.mjs` | 拒绝带着位置：同一个 not-now 可能来自冻结、排队、已关闭三道闸，类别分不开它们， |
| `test/roadmap.test.mjs` | （没有首句：补一句它回答什么） |
| `test/rules.test.mjs` | （没有首句：补一句它回答什么） |
| `test/settings.test.mjs` | settings：这一个工作区的开关——只读时印得出来，改一格时账本与镜像都动， |
| `test/state-session.test.mjs` | （没有首句：补一句它回答什么） |
| `test/submit-expect-exit.test.mjs` | 验证「拒绝也是正确行为」的交付：命令本来就该退 3。 |
| `test/support/adapter.mjs` | test/support/adapter.mjs：适配器用例共用的「够用的宿主」。 |
| `test/support/affected.mjs` | scripts/affected.mjs: 改完先跑这一句。 |
| `test/support/cli.mjs` | （没有首句：补一句它回答什么） |
| `test/support/lib.mjs` | test/support/lib.mjs：每个用例一个临时工作区。 |
| `test/support/run-suite.mjs` | run-suite：跑一遍全量，并在前后各收一次临时工作区。 |
| `test/support/scratch.mjs` | test/support/scratch.mjs：用例要一个真目录来试「外部卡」或「外部状态」，建了就收。 |
| `test/task-claim.test.mjs` | 命令写条目也有「谁来做」那条规矩：被别人领走的条目，task done 不能替人交。 |
| `test/task-cli.test.mjs` | 条目层的两条路：命令（deed task …）与清单（改文件 + submit）。 |
| `test/task-segment.test.mjs` | 命令写条目也要守「段」的规矩：还在接收交付的那一段接新活；那一段关了，新的活另起一段， |
| `test/tree.test.mjs` | （没有首句：补一句它回答什么） |
| `test/verbs-map.test.mjs` | 分派表跟着动词一起长：kind 有、动词有，两条都用守卫看住。 |
| `test/version.test.mjs` | （没有首句：补一句它回答什么） |
| `test/write-gate.test.mjs` | 账本只有一个入口：lib/record 的 record / recordMany，闸在 core/policy/gate/write。 |
