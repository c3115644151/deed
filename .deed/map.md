# 这份代码由哪些文件组成

每一行由文件自己的首行注释生成（deed map --write）。改文件时改那句注释，地图跟着变。
有文件没有首句的，在下面标出来——地图上不写它回答什么，读的人就得自己读一遍。

| 文件 | 它回答什么 |
| --- | --- |
| `adapters/dsh/index.js` | deed 的 DSH 适配器：把客户端里真实发生的事交回工作区的账本。 |
| `adapters/dsh/prompt.mjs` | adapters/dsh/prompt：要交给审查者的那几行字，以及 --due 答案里那三个小问题的读法。 |
| `adapters/dsh/spawn.mjs` | adapters/dsh/spawn：起一个审查者。三个构建的 API 名字不一样，这里按能力挑，挑不到就换下一个。 |
| `adapters/dsh/verdicts.mjs` | （没有首句：补一句它回答什么） |
| `board/gate/judgement.mjs` | board/gate/judgement：面板上判决那一下——审查通过之后由人按的那一格。 |
| `board/gate/period-review.mjs` | board/gate/period-review：面板上「整期审」那一下——出一份期审清单。 |
| `board/gate/review-start.mjs` | board/gate/review-start：面板上「开始审查」那一下——出一份段审清单。 |
| `board/gate/shared.mjs` | board/gate/shared：六个闸共用的四件小事——重放、认期、递清单、拒人。 |
| `board/gate/sign.mjs` | board/gate/sign：面板上签收那一下——一个人为一整期签下的那句话。 |
| `board/gates.mjs` | 人只在面板上出手：命令行那条路关掉了，因为「人按的」与「程序跑的」必须在账本上分得开： |
| `board/page.mjs` | page: 一页 HTML 自带的样式与浏览器脚本——两段都是纯字符串，服务端不在这里判断。 |
| `board/render/accept.mjs` | accept: 验收屏——每段的结论卡、期审、以及签收要做的那几条。 |
| `board/render/archive.mjs` | archive: 以前的期怎么结束的——签收还是归档，各段最后落在哪一格。 |
| `board/render/decide.mjs` | decide: 讨论的四格——主线、已定、未定、已否。 |
| `board/render/directive.mjs` | directive: 页面顶上那一块「下一步是谁、要做什么」——指令原文、谁欠着、 |
| `board/render/discuss.mjs` | discuss: 讨论屏——先是四格（现在定到哪了），再是原文时间线（怎么走到这里的）。 |
| `board/render/exec.mjs` | exec: 执行屏——把段按从新到旧排开，每段一张卡。 |
| `board/render/feeds.mjs` | discuss 屏里那两条长列表与它们的一行：时间线、要点，以及「一轮说成一段话」。 |
| `board/render/findings.mjs` | findings: 审查者点了哪几条——每条折成一行，标题与正文分开，点开看依据。 |
| `board/render/groups.mjs` | groups: 一段里那几组条目怎么摆。 |
| `board/render/index.mjs` | render: document -> one page of HTML. Pure: same document, same bytes. |
| `board/render/judgement.mjs` | judgement: 一条任务的判定痕迹——最近一次被判成什么、谁判的、还算不算数。 |
| `board/render/parts.mjs` | parts: 一页 HTML 里那些不带判断的小件——转义、时区、标记、命令按钮、屏头、 |
| `board/render/segmentcard.mjs` | segmentcard: 一段收了多少活、走到哪一步——条数、进度、审查结论、段里的条目。 |
| `board/render/taskcard.mjs` | taskcard: 一条任务现在是什么样——状态、份数、最近一次判定、交付记录、撤回。 |
| `board/render/verdict-history.mjs` | verdict-history: 这一段走过几份清单、判过几次——屏上原来只剩最后那一帧， |
| `board/render/verdicts.mjs` | verdicts: 一段被判成什么——这一段的结论卡；一期也一样，单独一张。 |
| `board/routes/events.mjs` | board/routes/events：GET /events —— 一条 SSE，账本一动就说一句。 |
| `board/routes/gate.mjs` | board/routes/gate：POST /gate —— 面板唯一收的写入口。 |
| `board/routes/meta.mjs` | board/routes/meta：GET /__deed —— 这个进程是谁（路径、pid、端口、代码指纹）。 |
| `board/routes/page.mjs` | board/routes/page：GET / —— 整页。 |
| `board/routes/retire.mjs` | board/routes/retire：POST /__deed/retire —— 让位。这个号要给新代码用了。,// 谁都不是杀手：面板自己收摊，端口随之放开。 |
| `board/routes/shared.mjs` | board/routes/shared：几条路共用的事——重放、账本读不动时怎么说、这台机器的时区与代码指纹。 |
| `board/routes/state.mjs` | board/routes/state：GET /state —— 这一屏的机器可读版（页面画的东西，同一套判断）。 |
| `board/serve.mjs` | serve: the same page, live. GET only, one port, no writes, no build step. |
| `cli/command.mjs` | cli/command.mjs：一条命令的样子只写一次。 |
| `cli/debug/axes.mjs` | cli/debug/axes.mjs：窗口的两条轴——按天、按版本。 |
| `cli/debug/checks.mjs` | cli/debug/checks.mjs：体检的历史——每一跑一次的逐条判定，按条数出「红了多久」。 |
| `cli/debug/refusals.mjs` | cli/debug/refusals.mjs：被拒的两张表——按类别、按位置。 |
| `cli/debug/summary.mjs` | cli/debug/summary.mjs：观察层的账怎么算——窗口内每个动词的调用/退出码/耗时/开关，以及没出现过的。 |
| `cli/decide/rows.mjs` | cli/decide/rows: 四格各自要写的账本行——一格一条，动词只负责认格子。 |
| `cli/decide/write.mjs` | cli/decide/write: 四格里落哪一格、那一格缺了什么要说清。动词只转手到这里。 |
| `cli/deed.mjs` | !/usr/bin/env node |
| `cli/init/neighbors.mjs` | cli/init/neighbors.mjs：这个目录里已经有的规范——摊开给人看，逐条说 deed 不重复管哪一件。 |
| `cli/ledger.mjs` | （没有首句：补一句它回答什么） |
| `cli/panel.mjs` | （没有首句：补一句它回答什么） |
| `cli/pins.mjs` | 一条交付指着哪些路径：它碰过的那些、此刻还是普通文件的。 |
| `cli/plan.mjs` | plan: the one file both sides edit. A person or an agent reads the draft, |
| `cli/review/period-answer.mjs` | cli/review/period-answer.mjs |
| `cli/review/period-sheet.mjs` | cli/review/period-sheet.mjs |
| `cli/review/period.mjs` | cli/review/period.mjs |
| `cli/review/rebut.mjs` | cli/review/rebut: 执行者对着一条判定写一句解释。 |
| `cli/review/refusal.mjs` | cli/review/refusal.mjs |
| `cli/review/results.mjs` | cli/review/results.mjs |
| `cli/review/route.mjs` | cli/review/route.mjs |
| `cli/review/seal.mjs` | cli/review/seal.mjs |
| `cli/review/segment-answer.mjs` | cli/review/segment-answer.mjs |
| `cli/review/segment-door.mjs` | cli/review/segment-door.mjs |
| `cli/review/segment-sheet.mjs` | cli/review/segment-sheet.mjs |
| `cli/review/segment.mjs` | cli/review/segment.mjs |
| `cli/review/withdraw.mjs` | cli/review/withdraw.mjs |
| `cli/session.mjs` | The command surface. Every verb appends an event; none of them edit state |
| `cli/session/base.mjs` | cli/session/base.mjs：所有 cli 模块都要用的四样——工作目录、比较两行是否同一份、时刻、拒绝一句话。 |
| `cli/session/look.mjs` | cli/session/look.mjs：命令层要的几个小查询——这一期是谁、下一个号是什么、一句话怎么拆、命令面长什么样。 |
| `cli/session/parse.mjs` | （没有首句：补一句它回答什么） |
| `cli/session/report.mjs` | （没有首句：补一句它回答什么） |
| `cli/session/segments.mjs` | cli/session/segments.mjs：状态里「这一段现在是什么样」那一屏——要动的活、判没过的原话、结论。 |
| `cli/session/state.mjs` | （没有首句：补一句它回答什么） |
| `cli/session/write.mjs` | （没有首句：补一句它回答什么） |
| `cli/spec.mjs` | 一个动词认哪些开关，只有这一处说。parse 拿它拒掉拼错的开关，帮助也拿它排版： |
| `cli/submit-body.mjs` | cli/submit-body.mjs |
| `cli/submit/after.mjs` | cli/submit/after.mjs：记完账之后要说与要核的那几件事。一条事件都没落成之前不说话。 |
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
| `cli/trace.mjs` | trace: how the command surface was actually invoked. |
| `cli/verbs/brief.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/check.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/debug.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/decide.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/init.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/judge.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/map.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/panel.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/plan.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/project.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/reply.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/review.mjs` | cli/verbs/review.mjs |
| `cli/verbs/say.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/serve.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/sign.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/state.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/submit.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/topic.mjs` | （没有首句：补一句它回答什么） |
| `core/checks.mjs` | core/checks.mjs：体检层的登记表。 |
| `core/checks/background.mjs` | core/checks/background.mjs：一条检查。 |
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
| `core/events/legacy.mjs` | events/legacy: 只读。旧账本里还有这几种行，命令面已经不再产生它们。 |
| `core/events/project.mjs` | events/project：工作区被声明成项目这一行的形状。 |
| `core/events/review-brief.mjs` | events/review-brief: 清单交出去——谁看、看哪一段、看的是哪一份；以及撤回来。 |
| `core/events/review-decision.mjs` | events/review-decision: 用户按下的判决——放行一段；以及第 22 版起不再收的推翻。 |
| `core/events/review-log.mjs` | events/review-log: 结论这一行本身——看的是哪一段、谁判的、判成什么、对着哪份清单。 |
| `core/events/review-rebut.mjs` | events/review-rebut: 执行者对着一条判定说清「为什么我是这样做的」。 |
| `core/events/review-results.mjs` | events/review-results: 一份结论按条落下的判定——每条标准一判、重做要点的放弃理由。 |
| `core/events/segment.mjs` | events/segment: 段的开与关，以及旧账本里 judge.* 那两种结局。 |
| `core/events/session.mjs` | events/session: 一期怎么开、怎么结束；项目声明与审查设置的改动也在这里。 |
| `core/events/shape.mjs` | events/shape: 事件行的形状——含义版本表、写者版本、校验用的小工具。 |
| `core/events/talk.mjs` | events/talk: 谁说了什么。turn 是人开口的那一轮，reply 是我这一侧的原话，point 是从原文里挑出来的要点。 |
| `core/events/topic.mjs` | events/topic: 议题的三种行——创建、确认成立、确认出口。 |
| `core/events/work-bytes.mjs` | events/work-bytes: 交付带着哪些文件——一段路径清单，没有别的了。 |
| `core/events/work-done.mjs` | events/work-done: 交付这一行本身——谁交的、凭的什么、属于哪一批；以及撤回、延后、放弃。 |
| `core/events/work-entry.mjs` | events/work-entry: 一条活怎么写进来——加的什么、依据哪一句、标题与标准。 |
| `core/events/work-expects.mjs` | events/work-expects: 交付时它说会看到的那段话——命令原文与必须印出来的期望。 |
| `core/events/work-move.mjs` | events/work-move: 一条活怎么换位置——先后、改到下一段、把那一挪收回来。 |
| `core/events/work-run.mjs` | events/work-run: 交付时那条命令自己报了什么——命令原文、退出码、条数、指纹、时刻。 |
| `core/facts/ask-state.mjs` | facts/ask-state.mjs：一个问题的结句只从这里改。 |
| `core/facts/decide-state.mjs` | facts/decide-state: 讨论的四个格——主线、已定、未定、已否。 |
| `core/facts/errors.mjs` | facts/errors: 重放遇到「这一行会让文档变成不可能的样子」时，唯一的那一句「不许」。 |
| `core/facts/lookup.mjs` | facts/lookup: 按号取一条，取不到就说清哪一刻没有——两种条目共用这一处， |
| `core/facts/paths.mjs` | facts/paths: 路径与通配符的比较——把"这一条改动落在要不要审的路径上"变成一次干净的匹配。 |
| `core/facts/review-state.mjs` | facts/review-state.mjs：一份审查结论（review.log 那一行、判决那一行）被作废的痕迹只从这里改。 |
| `core/facts/review.mjs` | facts/review: 一次审查此刻"在等谁"——清单交出去了在等结论，结论落下了在等判决。 |
| `core/facts/segment-state.mjs` | facts/segment-state.mjs：一段的状态只从这里改。 |
| `core/facts/segment.mjs` | facts/segment: 段的事实——哪一段在收活、哪一段在等判决、这一段还收不收新条目。 |
| `core/facts/session-state.mjs` | facts/session-state.mjs：一期的目的、标题、结束与签收只从这里改。 |
| `core/facts/session.mjs` | facts/session: 一期（session）里的事实——谁开了它、它的原文、它手上有什么。 |
| `core/facts/sheet.mjs` | facts/sheet: 这一条在不在当前那份清单上——在审的那份、或等判决的那份。 |
| `core/facts/task-state.mjs` | facts/task-state.mjs：一条条目的状态只从这里改。 |
| `core/facts/task.mjs` | facts/task: 条目（task）的事实——它在哪一段、动过没有、上一次判定是什么。 |
| `core/facts/topic-state.mjs` | facts/topic-state.mjs：议题与要点的状态只从这里改。 |
| `core/facts/turns.mjs` | facts/turns: 轮次——只有人开口的那一轮数进去；编号是给讨论里的引用一个锚点。 |
| `core/fold.mjs` | fold: 账本 -> 文档。纯的：同样的行永远得到同一份文档；这里没有时钟（时刻来自行本身）。 |
| `core/policy/gate/frozen.mjs` | policy/gate/frozen：审查期间的冻结——哪些行此刻不许落。 |
| `core/policy/gate/queued.mjs` | policy/gate/queued：清单预排的段只记条目——前面那段判过、关闭之后它才接过活。 |
| `core/policy/gate/write.mjs` | policy/gate/write：一行要进账本之前，先过这扇门。 |
| `core/policy/gates.mjs` | policy/gates：人该在哪儿出手——哪一格开着、为什么关着。 |
| `core/policy/gates/judgement.mjs` | policy/gates/judgement：判决这一格——审查通过了，这一段交回给人判过不过。 |
| `core/policy/gates/period.mjs` | policy/gates/period：期审这一格——各段都关了、没有未做与未判，才谈这一期做成的样子。 |
| `core/policy/gates/review.mjs` | policy/gates/review：开始审查这一格——收活的那一段有新改动、没人在判，才由人按下。 |
| `core/policy/gates/shared.mjs` | policy/gates/shared：这一层共用的两件小事——哪一期、这一期叫什么。 |
| `core/policy/gates/sign.mjs` | policy/gates/sign：签收这一格——这一期该结的都结了，才轮到人说那句话。 |
| `core/policy/period.mjs` | policy/period: 期审——这一期做成的样子该不该判、判过之后还成不成立。 |
| `core/policy/phrase/brief.mjs` | phrase/brief: 讨论阶段该落一格了，说成人话。 |
| `core/policy/phrase/fail.mjs` | policy/phrase/fail: 不合格还在案那几句——点名压着、清单在身上、账本上已经没有可结的。 |
| `core/policy/phrase/index.mjs` | policy/phrase: 每种状态那段人话的表。这里只查表，不判——判断全在 step/（它一个字也不读）。 |
| `core/policy/phrase/outcome-review.mjs` | policy/phrase/outcome-review：一段审查结论该怎么念。 |
| `core/policy/phrase/outcome.mjs` | policy/phrase/outcome：一条已经落进账本的结论，该怎么说给作者听。 |
| `core/policy/phrase/period.mjs` | policy/phrase/period: 期审的四句——落期审结论、重新开始期审、结清点名的那几段、开始期审。 |
| `core/policy/phrase/review.mjs` | policy/phrase/review: 段审那几句——清单在身上、还没有结论、清单旧了要另出一份。 |
| `core/policy/phrase/segment.mjs` | policy/phrase/segment: 段上那几句人话——判决、签收、交付、补文件、免审封存。 |
| `core/policy/phrase/start.mjs` | policy/phrase/start: 还没有会话 / 还没有段。两句都是「先写进账本」，不是「先想清楚」。 |
| `core/policy/review/brief.mjs` | policy/review/brief: 审查者手上那份清单是哪一份、还新不新鲜。 |
| `core/policy/review/drift.mjs` | policy/review/drift: 账本里的审查设置与磁盘上写的是不是同一回事。 |
| `core/policy/review/due-period.mjs` | policy/review/due-period: 期审该不该开始、手上有没有一份没人回答的期审清单。 |
| `core/policy/review/due-segment.mjs` | policy/review/due-segment: 段审该不该开始——能不能出清单只问 sheet-now 一处。 |
| `core/policy/review/due-sheet.mjs` | policy/review/due-sheet: 这一段的清单发不发——手上那份还算数就落结论，否则另出一份。 |
| `core/policy/review/due.mjs` | policy/review/due: 「现在该谁审、清单在哪」。宿主插件拿这一句决定起不起一个审查者， |
| `core/policy/review/gate.mjs` | policy/review/gate: 这一段该不该审、此刻有没有可判的东西。审查能不能开始只有这里说得算。 |
| `core/policy/review/hand.mjs` | policy/review/hand: 该谁审的那只手叫什么名字。 |
| `core/policy/review/settled-result.mjs` | policy/review/settled-result：这一条上一次的判定还算不算数。 |
| `core/policy/review/shape.mjs` | policy/review/shape：一份结论的逐条判定立不立得住——只回答这一个问题。 |
| `core/policy/review/sheet-now.mjs` | policy/review/sheet-now: 这一段此刻能不能出一份新清单。 |
| `core/policy/review/standing.mjs` | policy/review/standing: 审查对这一段此刻的全部事实，一次算清。 |
| `core/policy/review/stands.mjs` | policy/review/stands: 这句结论能不能拿来判决。 |
| `core/policy/review/state.mjs` | policy/review/state: 这一段现在处于哪种审查状态——结论在案、缺了、免审、没有可判的。 |
| `core/policy/review/task-needs.mjs` | policy/review/task-needs: 一条交付落在哪——真的碰过的路径与声明过的路径一样算。 |
| `core/policy/review/verdict.mjs` | policy/review/verdict: 这一段在案的结论是哪一份。被作废的不算，被后一份顶掉的也不算。 |
| `core/policy/review/wanted.mjs` | review/wanted: 这一段按审查设置该等什么——免审等封存、要审等清单、有活却一条没交等封存。 |
| `core/policy/segment.mjs` | policy/segment: 段的推进——哪一段收活、哪一段在等、还能不能再收新条目。 |
| `core/policy/session.mjs` | policy/session: 谁在推进、这一期是什么形态、目的与压力数。 |
| `core/policy/sign/blockers.mjs` | policy/sign/blockers: 签收这一下被哪几句话挡住。每一句由它自己那一格说，这里只按顺序排。 |
| `core/policy/sign/debt.mjs` | policy/sign/debt: 欠着但不当门的那几条——人看得见，系统不替人决定怎么处置。 |
| `core/policy/sign/exempt.mjs` | policy/sign/exempt: 没经过审查就结束的段：签收时要把它们摆出来，别让"免审"变成没人知道。 |
| `core/policy/sign/notes.mjs` | policy/sign/notes：签收那一刻要说出来的几句话——不是拦，是让「这一次签收放过了什么」在眼前。 |
| `core/policy/sign/open-stop.mjs` | policy/sign/open-stop: 手上还开着的那一段为什么还不能封。 |
| `core/policy/sign/period-stop.mjs` | policy/sign/period-stop: 段都关了还不算这一期过完——要有人判「这一期做成的样子」。签收压在期审后面。 |
| `core/policy/sign/pin-stop.mjs` | policy/sign/pin-stop: 要审的段里，有交付什么也没指着——签收前得先记下它指着什么。 |
| `core/policy/sign/seal.mjs` | policy/sign/seal: 免审段要人封一次，理由写在账本里；但它不能顶替审查结论：要审的段封不了。 |
| `core/policy/sign/topic-stop.mjs` | policy/sign/topic-stop: 讨论域还等你按的那几下——议题没出口就不该变成任务。 |
| `core/policy/sign/work-stop.mjs` | policy/sign/work-stop: 开着的段之外还欠着的活——那是段级视角看不见的；段里的由这一段自己说。 |
| `core/policy/stage.mjs` | policy/stage: 这一段此刻是什么样——面板卡片、状态屏、清单上那句"还没轮到"，都从这里取。 |
| `core/policy/step.mjs` | policy/step: 下一步是谁、做什么——判断在这里，人话在 phrase/。 |
| `core/policy/step/brief.mjs` | step/brief: 讨论阶段该落一格了。 |
| `core/policy/step/deliver.mjs` | policy/step/deliver: 还有没交付的条目——下一步是作者把这一条交出来。 |
| `core/policy/step/fail-brief.mjs` | policy/step/fail-brief: 手上那份清单是审查者的活：清单发出去、还没人回答，下一步是落结论。 |
| `core/policy/step/fail-closed.mjs` | policy/step/fail-closed: 没有压着的条目了——旧账本没点名 / 点名的放弃了 / 已经重新交付。 |
| `core/policy/step/fail-stuck.mjs` | policy/step/fail-stuck: 不合格压着还没重新交付的条目。延后不是放弃：说"先重新交付"才是实话。 |
| `core/policy/step/fail.mjs` | policy/step/fail: 不合格还在案——先看有没有压着的条目，再看清单，最后看账本上还有什么可结。 |
| `core/policy/step/judgement.mjs` | policy/step/judgement: 审查通过只把这一段交回来：此刻轮到人判，它不是签收，也不是再审。 |
| `core/policy/step/missing.mjs` | policy/step/missing: 这一段还没有结论。清单在身上就落它，不在就等人按「开始审查」。 |
| `core/policy/step/named.mjs` | policy/step/named: 不合格点名的条目——按 id 从账本里找回那几条（找不到的就不是这一期的事）。 |
| `core/policy/step/opening.mjs` | policy/step/opening: 还没有段——范围说完就在清单里写第一条任务，段跟着条目开出来。 |
| `core/policy/step/period.mjs` | policy/step/period: 段都关了——还没人判这一期做成的样子时，下一步是期审，不是签收。 |
| `core/policy/step/pin.mjs` | policy/step/pin: 要审的段里，交付没记下文件——先补上它，清单才有东西可判。 |
| `core/policy/step/review.mjs` | policy/step/review: 段审这一段该轮到谁——清单在身上、等清单、还是免审封存。 |
| `core/policy/step/sign.mjs` | policy/step/sign: 段都关了——下一步把话交给签收的人；拦住他的是哪几句由 sign/ 说。 |
| `core/policy/task.mjs` | policy/task: 条目的查询与排序——这一期有哪些、各在什么状态、上一次交给了什么。 |
| `core/replay/index.mjs` | replay: 把账本里的一行变成"文档现在是什么"。 |
| `core/replay/owners.mjs` | core/replay/owners.mjs：哪些字段只许哪几个模块写。 |
| `core/replay/reducers/brief.mjs` | review 域（一）：清单交出去、撤回。这里回答「卷子出门了没有」。 |
| `core/replay/reducers/decide.mjs` | decide 域：讨论的四格。一条事件，target 说落进哪一格。 |
| `core/replay/reducers/delivery.mjs` | work 域（二）：交付与撤回。一条活从「没做」变成「做了」，以及延后、放弃这两种收尾。 |
| `core/replay/reducers/legacy.mjs` | legacy 域：只读。旧账本里还有这几种行，命令面已经不再产生它们。 |
| `core/replay/reducers/segment.mjs` | segment 域：段的开与关，以及旧账本里那两种结局（judge.pass / judge.rework）的读法。 |
| `core/replay/reducers/session.mjs` | session 域：一期怎么开、怎么结束；项目声明、审查设置、目的的改动也在这一域。 |
| `core/replay/reducers/talk.mjs` | talk 域：谁说了什么。原文两半（人说的 turn / 我说的 reply），以及从原文里挑出来的要点。 |
| `core/replay/reducers/topic-confirm.mjs` | topic 域（两次确认）：人先按成立（正文成文），再按出口（锁定之后才能变成条目）。 |
| `core/replay/reducers/topic-create.mjs` | topic 域（创建）：改正文或新建议题——议题号、替换哪一份正文、统合哪些要点。 |
| `core/replay/reducers/verdict.mjs` | review 域（二）：结论落下与被推翻。清单的发出与撤回在 brief.mjs。 |
| `core/replay/reducers/work-carry.mjs` | replay/work/carry: 把没做完的条目改到下一段——以及把它拿回来。 |
| `core/replay/reducers/work.mjs` | work 域（一）：条目怎么立、怎么改说法、怎么在段之间挪。 |
| `core/replay/verdict/apply.mjs` | replay/verdict/apply: 一份结论落下之后，这一段与被点名的条目变成什么样。 |
| `core/replay/verdict/check.mjs` | replay/verdict/check: 一份结论读不读得动——卷子上还有没有没交的、在案的是不是还压着、 |
| `core/replay/verdict/results.mjs` | replay/verdict/results: 逐条判定齐不齐——这一问的答案在 policy/review/shape，这里只按版本决定问不问。 |
| `core/stale.mjs` | stale: 机械判一条任务的标准是不是已经过期。 |
| `lib/brief.mjs` | （没有首句：补一句它回答什么） |
| `lib/format.mjs` | 给人看的时间：账本里存 UTC，清单与终端里按本机时区显示。 |
| `lib/heartbeat.mjs` | 心跳：轮次是事实的容器。漏记一轮，这一轮做的事就挂不到"当时那句话"上—— |
| `lib/landed.mjs` | （没有首句：补一句它回答什么） |
| `lib/map.mjs` | lib/map.mjs：从代码里读出「这份代码由哪些文件组成、每个文件回答什么」。 |
| `lib/panel.mjs` | （没有首句：补一句它回答什么） |
| `lib/record.mjs` | 一条要落进账本的行：先重放、再校验、最后追加一件事，写成一处。 |
| `lib/store.mjs` | store: the ledger on disk. Append-only, one line per event, monthly files. |
| `lib/tmp.mjs` | lib/tmp.mjs：临时文件的唯一入口。谁要写临时件，都从这里拿目录。 |
| `lib/tree.mjs` | ---- 同形函数体：拆开之后，同一条逻辑被抄到第二处，靠它对账 ---- |
| `lib/version.mjs` | 版本：账本可能比手上的程序新。这不是猜想——每一行都记着两样东西： |
| `lib/words.mjs` | words: what the workspace tells a person or an agent about deed. |
| `test/adapter-review.test.mjs` | T153：适配器的两条审查路——同一段复用同一个审查者，整期审另开一个。 |
| `test/adapter-verdicts.test.mjs` | 结论落进账本之后，得有人把作者叫回来：这条盯账本的线自己不能猜，也不能重播。 |
| `test/board.test.mjs` | （没有首句：补一句它回答什么） |
| `test/checks.test.mjs` | （没有首句：补一句它回答什么） |
| `test/cli-debug.test.mjs` | （没有首句：补一句它回答什么） |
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
| `test/discussion.test.mjs` | 讨论域：原文（turn）与议题（topic）。要点那一层撤掉了（它是习惯，不是门）； |
| `test/docs.test.mjs` | docs: the paste block in the README is the one the command prints. |
| `test/fold.test.mjs` | （没有首句：补一句它回答什么） |
| `test/heartbeat.test.mjs` | （没有首句：补一句它回答什么） |
| `test/plan.test.mjs` | （没有首句：补一句它回答什么） |
| `test/rules.test.mjs` | （没有首句：补一句它回答什么） |
| `test/support/affected.mjs` | scripts/affected.mjs: 改完先跑这一句。 |
| `test/support/cli.mjs` | （没有首句：补一句它回答什么） |
| `test/support/lib.mjs` | test/support/lib.mjs：每个用例一个临时工作区。 |
| `test/trace.test.mjs` | 观测层：一次调用一行。这里钉的是「拒绝」这一行里那几个只记客观量的字段。 |
| `test/tree.test.mjs` | （没有首句：补一句它回答什么） |
| `test/version.test.mjs` | （没有首句：补一句它回答什么） |
| `test/write-gate.test.mjs` | 账本只有一个入口：lib/record 的 record / recordMany，闸在 core/policy/gate/write。 |
