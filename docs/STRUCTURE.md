# STRUCTURE · 这份代码由哪些文件组成

> 一行一个文件：它回答什么问题。新文件先在这里占一行再写实现；
> 体检里 `tree` 那条会对账——目录里有、这里没有，或者这里有、目录里没有，都报出来。

| 文件 | 它回答的问题 |
|---|---|
| `adapters/dsh/verdicts.mjs` | 审查者落完结论，得有人把作者叫回来。账本里出现"结论"这一行就是那一刻 |
| `board/gates.mjs` | 人只在面板上出手 |
| `board/page.mjs` | page |
| `board/render/accept.mjs` | accept |
| `board/render/archive.mjs` | archive |
| `board/render/directive.mjs` | directive |
| `board/render/discuss.mjs` | discuss |
| `board/render/feeds.mjs` | 讨论屏那两条长列表（时间线与要点）——最近若干条在外，更早的折起 |
| `board/render/groups.mjs` | 一段里那四组条目怎么摆——已了结的两组折成一行，号仍列在那一行里 |
| `board/render/exec.mjs` | exec |
| `board/render/findings.mjs` | findings |
| `board/render/index.mjs` | render |
| `board/render/judgement.mjs` | judgement |
| `board/render/parts.mjs` | parts |
| `board/render/segmentcard.mjs` | segmentcard |
| `board/render/taskcard.mjs` | taskcard |
| `board/render/topics.mjs` | topics |
| `board/render/verdict-history.mjs` | verdict-history |
| `board/render/verdicts.mjs` | verdicts |
| `board/serve.mjs` | serve |
| `cli/command.mjs` | cli/command.mjs |
| `cli/debug/summary.mjs` | cli/debug/summary.mjs |
| `cli/deed.mjs` | 命令面只做一件事 |
| `cli/ledger.mjs` | 账本校验 |
| `cli/panel.mjs` | 面板跟着命令走，不跟着开机走 |
| `cli/pins.mjs` | 一条交付记下的两样东西 |
| `cli/plan.mjs` | plan |
| `cli/point/check.mjs` | cli/point/check.mjs |
| `cli/point/target.mjs` | cli/point/target.mjs |
| `cli/review/period-answer.mjs` | cli/review/period-answer.mjs |
| `cli/review/period-sheet.mjs` | cli/review/period-sheet.mjs |
| `cli/review/period.mjs` | cli/review/period.mjs |
| `cli/review/refusal.mjs` | cli/review/refusal.mjs |
| `cli/review/results.mjs` | cli/review/results.mjs |
| `cli/review/route.mjs` | cli/review/route.mjs |
| `cli/review/seal.mjs` | cli/review/seal.mjs |
| `cli/review/segment-answer.mjs` | cli/review/segment-answer.mjs |
| `cli/review/segment-door.mjs` | cli/review/segment-door.mjs |
| `cli/review/segment-sheet.mjs` | cli/review/segment-sheet.mjs |
| `cli/review/segment.mjs` | cli/review/segment.mjs |
| `cli/review/withdraw.mjs` | cli/review/withdraw.mjs |
| `cli/session.mjs` | The command surface. Every verb appends an eve |
| `cli/session/base.mjs` | cli/session/base.mjs |
| `cli/session/look.mjs` | cli/session/look.mjs |
| `cli/session/parse.mjs` | cli/session/parse.mjs |
| `cli/session/report.mjs` | cli/session/report.mjs |
| `cli/session/segments.mjs` | cli/session/segments.mjs |
| `cli/session/state.mjs` | cli/session/state.mjs |
| `cli/session/write.mjs` | cli/session/write.mjs |
| `cli/spec.mjs` | 一个动词认哪些开关，只有这一处说。parse 拿它拒掉拼错的开关，帮助也拿它排版 |
| `cli/submit-body.mjs` | cli/submit-body.mjs |
| `cli/submit/claims.mjs` | cli/submit/claims.mjs |
| `cli/submit/delivery.mjs` | cli/submit/delivery.mjs |
| `cli/submit/echo.mjs` | cli/submit/echo.mjs |
| `cli/submit/entries.mjs` | cli/submit/entries.mjs |
| `cli/submit/finish.mjs` | cli/submit/finish.mjs |
| `cli/submit/forfeit.mjs` | cli/submit/forfeit.mjs |
| `cli/submit/gate.mjs` | cli/submit/gate.mjs |
| `cli/submit/numbers.mjs` | cli/submit/numbers.mjs |
| `cli/submit/orders.mjs` | cli/submit/orders.mjs |
| `cli/submit/spread.mjs` | 次序变了之后怎么发号——保住尽量多的旧号，只给真挪了的那几条取中点 |
| `cli/submit/prologue.mjs` | cli/submit/prologue.mjs |
| `cli/submit/redelivery.mjs` | cli/submit/redelivery.mjs |
| `cli/submit/refusal.mjs` | cli/submit/refusal.mjs |
| `cli/submit/run.mjs` | cli/submit/run.mjs |
| `cli/submit/say.mjs` | 整批落不下去时那一屏话：位置有就印位置 |
| `cli/submit/dry.mjs` | 只看不落的那一路：--check 印出这一次会落哪几条事件，不记账 |
| `cli/submit/observed.mjs` | --run 那一侧：跑没跑、复用哪一次、要不要落缓存 |
| `cli/submit/after.mjs` | 记完账之后要说与要核的几件事：基线、复用的跑、对不上的交付 |
| `cli/submit/standards.mjs` | cli/submit/standards.mjs |
| `cli/submit/subject.mjs` | cli/submit/subject.mjs |
| `cli/submit/withdrawal.mjs` | cli/submit/withdrawal.mjs |
| `cli/topic/body.mjs` | cli/topic/body.mjs |
| `cli/topic/settle.mjs` | 把议题定下来（成立／锁出口）——标了「等你确认」的只人在面板上按 |
| `cli/topic/create.mjs` | cli/topic/create.mjs |
| `cli/topic/look.mjs` | cli/topic/look.mjs |
| `cli/topic/show.mjs` | cli/topic/show.mjs |
| `cli/trace.mjs` | trace |
| `cli/verbs/check.mjs` | 体检 |
| `cli/verbs/concepts.mjs` | 一个概念的改动半径 |
| `cli/verbs/debug.mjs` | （还没写：补一句它回答什么） |
| `cli/verbs/init.mjs` | Printing the block is the only way deed helps  |
| `cli/verbs/panel.mjs` | 一条命令只说一件事 |
| `cli/verbs/plan.mjs` | 清单 |
| `cli/verbs/point.mjs` | deed point |
| `cli/verbs/project.mjs` | "core=core |
| `cli/verbs/reply.mjs` | 我这一侧说的话也是原文 |
| `cli/verbs/review.mjs` | cli/verbs/review.mjs |
| `cli/verbs/say.mjs` | 一轮 = 你和用户之间的一轮对话。said 是位置参数 |
| `cli/verbs/serve.mjs` | Serving a directory that never took the hook w |
| `cli/verbs/sign.mjs` | 签收与归档是同一支笔的两种落法 |
| `cli/verbs/state.mjs` | 只读动词也过开关表 |
| `cli/verbs/submit.mjs` | 这个 verb 只做记账 |
| `cli/verbs/topic.mjs` | deed topic |
| `core/checks.mjs` | 体检层的登记表：一条检查一个文件，顺序只在这里 |
| `core/digest.mjs` | 一处算指纹 |
| `core/events/index.mjs` | events |
| `core/events/legacy.mjs` | events/legacy |
| `core/events/project.mjs` | events/project |
| `core/events/review-brief.mjs` | events/review-brief |
| `core/events/review-decision.mjs` | events/review-decision |
| `core/events/review-log.mjs` | events/review-log |
| `core/events/review-results.mjs` | events/review-results |
| `core/events/segment.mjs` | events/segment |
| `core/events/session.mjs` | events/session |
| `core/events/shape.mjs` | events/shape |
| `core/events/talk.mjs` | events/talk |
| `core/events/topic.mjs` | events/topic |
| `core/events/work-bytes.mjs` | events/work-bytes |
| `core/events/work-done.mjs` | events/work-done |
| `core/events/work-entry.mjs` | events/work-entry |
| `core/events/work-expects.mjs` | events/work-expects |
| `core/events/work-move.mjs` | events/work-move |
| `core/events/work-run.mjs` | events/work-run |
| `core/facts/ask-state.mjs` | facts/ask-state.mjs |
| `core/facts/errors.mjs` | facts/errors |
| `core/facts/lookup.mjs` | facts/lookup |
| `core/facts/paths.mjs` | facts/paths |
| `core/facts/review-state.mjs` | facts/review-state.mjs |
| `core/facts/review.mjs` | facts/review |
| `core/facts/segment-state.mjs` | facts/segment-state.mjs |
| `core/facts/segment.mjs` | facts/segment |
| `core/facts/session-state.mjs` | facts/session-state.mjs |
| `core/facts/session.mjs` | facts/session |
| `core/facts/sheet.mjs` | facts/sheet |
| `core/facts/task-state.mjs` | facts/task-state.mjs |
| `core/facts/task.mjs` | facts/task |
| `core/facts/topic-state.mjs` | facts/topic-state.mjs |
| `core/facts/turns.mjs` | facts/turns |
| `core/fold.mjs` | fold |
| `core/policy/gate/write.mjs` | policy/gate/write |
| `core/policy/period.mjs` | policy/period |
| `core/policy/phrase/fail.mjs` | policy/phrase/fail |
| `core/policy/phrase/index.mjs` | policy/phrase |
| `core/policy/phrase/outcome-review.mjs` | policy/phrase/outcome-review |
| `core/policy/phrase/outcome.mjs` | policy/phrase/outcome |
| `core/policy/phrase/period.mjs` | policy/phrase/period |
| `core/policy/phrase/review.mjs` | policy/phrase/review |
| `core/policy/phrase/segment.mjs` | policy/phrase/segment |
| `core/policy/phrase/start.mjs` | policy/phrase/start |
| `core/policy/phrase/topics.mjs` | policy/phrase/topics |
| `core/policy/review/brief.mjs` | policy/review/brief |
| `core/policy/review/drift.mjs` | policy/review/drift |
| `core/policy/review/due-period.mjs` | policy/review/due-period |
| `core/policy/review/due-segment.mjs` | policy/review/due-segment |
| `core/policy/review/due-sheet.mjs` | policy/review/due-sheet |
| `core/policy/review/sheet-now.mjs` | policy/review/sheet-now |
| `core/policy/review/due.mjs` | policy/review/due |
| `core/policy/review/gate.mjs` | policy/review/gate |
| `core/policy/review/hand.mjs` | policy/review/hand |
| `core/policy/review/scale.mjs` | policy/review/scale |
| `core/policy/review/shape.mjs` | policy/review/shape |
| `core/policy/review/stands.mjs` | policy/review/stands |
| `core/policy/review/state.mjs` | policy/review/state |
| `core/policy/review/task-needs.mjs` | policy/review/task-needs |
| `core/policy/review/verdict.mjs` | policy/review/verdict |
| `core/policy/review/weight.mjs` | policy/review/weight |
| `core/policy/segment.mjs` | policy/segment——哪一段收活、还收不收新条目 |
| `core/policy/stage.mjs` | policy/stage——这一段此刻是什么样（卡片、状态屏、清单上那句「还没轮到」） |
| `core/policy/review/standing.mjs` | 审查对这一段此刻的全部事实一次算清——在案结论、还立不立、要不要审、可不可判、动过没有 |
| `core/policy/review/wanted.mjs` | 审查这一侧要这一段交什么——免审等封存、要审等清单、有活却一条没交等封存 |
| `core/policy/session.mjs` | policy/session |
| `core/policy/sign/blockers.mjs` | policy/sign/blockers |
| `core/policy/sign/debt.mjs` | policy/sign/debt |
| `core/policy/sign/exempt.mjs` | policy/sign/exempt |
| `core/policy/sign/open-stop.mjs` | policy/sign/open-stop |
| `core/policy/sign/period-stop.mjs` | policy/sign/period-stop |
| `core/policy/sign/pin-stop.mjs` | policy/sign/pin-stop |
| `core/policy/sign/seal.mjs` | policy/sign/seal |
| `core/policy/sign/topic-stop.mjs` | policy/sign/topic-stop |
| `core/policy/sign/work-stop.mjs` | policy/sign/work-stop |
| `core/policy/step.mjs` | policy/step |
| `core/policy/step/deliver.mjs` | policy/step/deliver |
| `core/policy/step/fail-brief.mjs` | policy/step/fail-brief |
| `core/policy/step/fail-closed.mjs` | policy/step/fail-closed |
| `core/policy/step/fail-stuck.mjs` | policy/step/fail-stuck |
| `core/policy/step/fail.mjs` | policy/step/fail |
| `core/policy/step/judgement.mjs` | policy/step/judgement |
| `core/policy/step/missing.mjs` | policy/step/missing |
| `core/policy/step/named.mjs` | policy/step/named |
| `core/policy/step/opening.mjs` | policy/step/opening |
| `core/policy/step/period.mjs` | policy/step/period |
| `core/policy/step/pin.mjs` | policy/step/pin |
| `core/policy/step/review.mjs` | policy/step/review |
| `core/policy/step/sign.mjs` | policy/step/sign |
| `core/policy/step/stale.mjs` | policy/step/stale |
| `core/policy/step/topics.mjs` | policy/step/topics |
| `core/policy/task.mjs` | policy/task |
| `core/replay/index.mjs` | replay |
| `core/replay/owners.mjs` | core/replay/owners.mjs |
| `core/replay/reducers/brief.mjs` | review 域（一） |
| `core/replay/reducers/delivery.mjs` | work 域（二） |
| `core/replay/reducers/legacy.mjs` | legacy 域 |
| `core/replay/reducers/segment.mjs` | segment 域 |
| `core/replay/reducers/session.mjs` | session 域 |
| `core/replay/reducers/talk.mjs` | talk 域 |
| `core/replay/reducers/topic-confirm.mjs` | topic 域（两次确认） |
| `core/replay/reducers/topic-create.mjs` | topic 域（创建） |
| `core/replay/reducers/verdict.mjs` | review 域（二） |
| `core/replay/reducers/work-carry.mjs` | replay/work/carry |
| `core/replay/reducers/work.mjs` | work 域（一） |
| `core/replay/verdict/apply.mjs` | replay/verdict/apply |
| `core/replay/verdict/check.mjs` | replay/verdict/check |
| `core/replay/verdict/results.mjs` | replay/verdict/results |
| `core/stale.mjs` | stale |
| `lib/brief.mjs` | 审查清单是唯一落到账本外、又要交给别人的文件 |
| `lib/format.mjs` | 给人看的时间 |
| `lib/heartbeat.mjs` | 心跳 |
| `lib/landed.mjs` | 记账那一刻称下的字节就是这条记录指着的那份内容。读账本的人回不到那一刻， |
| `lib/panel.mjs` | 面板是这台机器上的一个进程，不是账本里的一件事 |
| `lib/record.mjs` | 一条要落进账本的行 |
| `lib/store.mjs` | store |
| `lib/tmp.mjs` | lib/tmp.mjs |
| `lib/tree.mjs` | ---- 同形函数体 |
| `lib/version.mjs` | 版本 |
| `lib/words.mjs` | words |
| `cli/debug/axes.mjs` | 窗口的两条轴：按天、按版本 |
| `core/policy/review/settled-result.mjs` | 上一次判定还算不算数（被动过就要重判） |
| `core/policy/gate/frozen.mjs` | 审查期间哪些行不许落（冻结、排队、撤回交付） |
| `core/policy/gate/queued.mjs` | 排在队里的段只记条目，交付等轮到 |
| `adapters/dsh/prompt.mjs` | 交给审查者的那几行字：第一份与复审 |
| `adapters/dsh/spawn.mjs` | 起一个审查者：三种 API 按能力挑 |
| `board/gate/shared.mjs` | 六个闸共用的四件小事 |
| `board/gate/review-start.mjs` | 面板上「开始审查」：出一份段审清单 |
| `board/gate/period-review.mjs` | 面板上「整期审」：出一份期审清单 |
| `board/gate/sign.mjs` | 面板上签收：一个人为一整期签下的那句话 |
| `board/gate/judgement.mjs` | 面板上判决：审查通过之后由人按 |
| `board/gate/topics.mjs` | 面板上议题的两下：成立与锁定 |
| `board/routes/shared.mjs` | 几条路由共用：重放、读不动的说法、时区与指纹 |
| `board/routes/page.mjs` | GET / 整页 |
| `board/routes/state.mjs` | GET /state 机器可读版 |
| `board/routes/events.mjs` | GET /events 一条 SSE |
| `board/routes/gate.mjs` | POST /gate 面板唯一写入口 |
| `board/routes/retire.mjs` | POST /__deed/retire 让位 |
| `board/routes/meta.mjs` | GET /__deed 这个进程是谁 |
| `cli/debug/checks.mjs` | 体检历史：哪一条红过几次、最近一次红 |
| `core/checks/shared.mjs` | 体检层共用：范式、层方向、上限与豁免 |
| `core/checks/workspace.mjs` | 账本读得动、审查设置已声明 |
| `core/checks/shape.mjs` | 文件树符合范式 |
| `core/checks/background.mjs` | 项目背景写没写 |
| `core/checks/system-layers.mjs` | 依赖方向（声明优先，内置表兜底） |
| `core/checks/file-size.mjs` | 一个文件在管几件事（分支硬/行数软） |
| `core/checks/registry.mjs` | 每种事件都有处理处 |
| `core/checks/free-names.mjs` | 用了别处的名字却没 import |
| `core/checks/duplicates.mjs` | 同一条逻辑没有第二处 |
| `core/checks/state-owners.mjs` | 一片状态只有一个写者 |
| `core/checks/trash.mjs` | 临时件只有一个根 |
| `core/checks/ignored.mjs` | 体检的一条：.gitignore 说了不进版本库的，版本库里要真的没有 |
| `core/checks/tree.mjs` | 地图与文件一一对上 |
| `cli/debug/refusals.mjs` | 被拒的两张表：按类别、按位置 |
| `test/trace.test.mjs` | 观测层：拒绝那一行记的量（含位置） |
| `adapters/dsh/index.js` | DSH 适配器：原文、惯例、该审时起一个审查者；任何异常都吞掉 |
| `core/policy/gates.mjs` | 人该在哪儿出手：哪一格开着、为什么关着 |
| `core/policy/gates/shared.mjs` | 这一层共用的两件小事：哪一期、这一期叫什么 |
| `core/policy/gates/sign.mjs` | 签收这一格：该结的都结了才轮到人说那句话 |
| `core/policy/gates/judgement.mjs` | 判决这一格：审查通过后交回给人判过不过 |
| `core/policy/gates/review.mjs` | 开始审查这一格：收活的那一段有新改动、没人在判 |
| `core/policy/gates/period.mjs` | 期审这一格：各段都关了才谈这一期做成的样子 |
| `core/policy/gates/topics.mjs` | 讨论域两下：议题确认成立 / 确认出口 |
