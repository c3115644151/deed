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
| `cli/review/answer/blocks/comment.mjs` | cli/review/answer/blocks/comment.mjs：<!-- … --> 那一块——跨行，进到 --> 为止。 |
| `cli/review/answer/blocks/extra.mjs` | cli/review/answer/blocks/extra.mjs：补充与为什么——不认行的形状，只把这句话收进对应的那一块。 |
| `cli/review/answer/blocks/head.mjs` | cli/review/answer/blocks/head.mjs：头里只有一条结论——通过／不通过／跳过，写两遍也算错。 |
| `cli/review/answer/blocks/heading.mjs` | cli/review/answer/blocks/heading.mjs：节标题——只认 每条的判定／补充／为什么，一级标题跳过，别的不认。 |
| `cli/review/answer/blocks/results.mjs` | cli/review/answer/blocks/results.mjs：每条的判定——一行一条，形状在 answer/row，这里只管收与不收。 |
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
| `cli/session/state.mjs` | cli/session/state.mjs：deed state 印出来的那几屏字——这一期、下一步、段与条目、欠着什么。 |
| `cli/session/state/archive.mjs` | cli/session/state/archive.mjs：已经在别处的期——归档那几行，以及最后一份期关掉之后那一句闸门。 |
| `cli/session/state/dossier.mjs` | cli/session/state/dossier.mjs：有档案时那几行——档案抬头、名字、入口、计划段、状态、目的。 |
| `cli/session/state/heading.mjs` | cli/session/state/heading.mjs：这一屏的抬头——哪一份 deed、项目声明、钩子、没有档案时的状态。 |
| `cli/session/state/next.mjs` | cli/session/state/next.mjs：屏幕下半截——下一步那一步、两条路、要改的清单、可用动词、账本行数。 |
| `cli/session/state/none.mjs` | cli/session/state/none.mjs：没有聚焦的档案时，那一句「去哪开一份」。 |
| `cli/session/state/owed.mjs` | cli/session/state/owed.mjs：欠着什么——审查那一行、未结、签收缺什么、这一段有多挤。 |
| `cli/session/state/pending.mjs` | cli/session/state/pending.mjs：堆着好几期等签时，那一行「去哪一次收完」。 |
| `cli/session/state/roadmap.mjs` | cli/session/state/roadmap.mjs：整体计划那三行——目标、进行中的段、之后排着的段。 |
| `cli/session/state/segments-view.mjs` | cli/session/state/segments-view.mjs：段的那一屏——先概述别的开着的段，再把接收交付的那一段细印。 |
| `cli/session/state/settings.mjs` | cli/session/state/settings.mjs：设置那几行——每一条改动，以及文件与账本不一致时的提示。 |
| `cli/session/write.mjs` | （没有首句：补一句它回答什么） |
| `cli/spec.mjs` | 一个动词认哪些开关，只有这一处说。parse 拿它拒掉拼错的开关，帮助也拿它排版： |
| `cli/submit-body.mjs` | cli/submit-body.mjs |
| `cli/submit/after.mjs` | cli/submit/after.mjs：记完账之后要说与要核的那几件事。一条事件都没落成之前不说话。 |
| `cli/submit/checkpoint.mjs` | cli/submit/checkpoint.mjs：这一批记账之前，给工作区拍一次快照。 |
| `cli/submit/claims.mjs` | cli/submit/claims.mjs |
| `cli/submit/criterion.mjs` | cli/submit/criterion.mjs |
| `cli/submit/criterion/expected.mjs` | cli/submit/criterion/expected.mjs：「期望：<命令> => <要看到的话>」这一种写法。 |
| `cli/submit/criterion/patterns.mjs` | cli/submit/criterion/patterns.mjs：标准那一句的几种写法——认哪种前缀、什么算「看得见的东西」。 |
| `cli/submit/criterion/phenomenon.mjs` | cli/submit/criterion/phenomenon.mjs：「看：<一句看得出的样子>」这一种写法。 |
| `cli/submit/delivery.mjs` | cli/submit/delivery.mjs |
| `cli/submit/dry.mjs` | cli/submit/dry.mjs：--check 走的那一路——只看清单这一面落不落得下去， |
| `cli/submit/dry/mismatch.mjs` | cli/submit/dry/mismatch.mjs：标准里那个数与交付行里那个数自相矛盾——不跑命令也看得出来，就在 --check 这一刻说。 |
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
| `cli/submit/run/cache.mjs` | cli/submit/run/cache.mjs：同一份字节上跑过的同一条命令，跑过的结果记在 .deed/tmp 里。 |
| `cli/submit/run/execute.mjs` | cli/submit/run/execute.mjs：真跑一次，并把「跑的是哪一棵树的哪一刻」一起记下来。 |
| `cli/submit/run/expects.mjs` | cli/submit/run/expects.mjs：「期望：<命令> => <要看到的话>」——真跑那条命令，看那句话在不在。 |
| `cli/submit/run/files.mjs` | cli/submit/run/files.mjs：「看：<路径> 里写着「那句话」」——打开文件就能核，不用跑命令。 |
| `cli/submit/run/reuse.mjs` | cli/submit/run/reuse.mjs：账本里有没有同一份字节上跑过的同一条命令。 |
| `cli/submit/run/say.mjs` | cli/submit/run/say.mjs：跑过的是什么、退出几比几——当场的那一句回执。 |
| `cli/submit/run/summary.mjs` | cli/submit/run/summary.mjs：一条命令的输出里那几个数，以及跑它时该有的环境。 |
| `cli/submit/say.mjs` | cli/submit/say.mjs：整批落不下去时，那一屏话。一句话一条，位置有就印位置。 |
| `cli/submit/standards.mjs` | cli/submit/standards.mjs |
| `cli/submit/subject.mjs` | cli/submit/subject.mjs |
| `cli/submit/withdrawal.mjs` | cli/submit/withdrawal.mjs |
| `cli/verbs/check.mjs` | check：体检的入口——诊断（默认）、治理入口（--govern）、机制清单（--mechanisms）、账本与门（--ledger/--gates）。 |
| `cli/verbs/check/all.mjs` | cli/verbs/check/all.mjs：全貌那一屏——13 条明细逐条印，不适用的照旧写「不适用」。 |
| `cli/verbs/check/diagnose.mjs` | cli/verbs/check/diagnose.mjs：默认那一屏——先读账本与树，再按 --self / --all / 项目诊断三选一。 |
| `cli/verbs/check/doors.mjs` | cli/verbs/check/doors.mjs：两扇门——账本能不能重放（--ledger）、宿主配置的门（--gates）。 |
| `cli/verbs/check/gate.mjs` | cli/verbs/check/gate.mjs：提交前那道门——同一份诊断，没有红项一声不吭，有红项退出 1。 |
| `cli/verbs/check/govern.mjs` | cli/verbs/check/govern.mjs：治理入口——先看有哪些入口，再看其中一个的步骤；--start 真的开一期。 |
| `cli/verbs/check/mechanisms.mjs` | cli/verbs/check/mechanisms.mjs：机制自检——每张卡、每个节点、每个动词、每个文件在不在，装配能不能过。 |
| `cli/verbs/check/project.mjs` | cli/verbs/check/project.mjs：项目诊断那一屏——只看「接管得了」的那几条，每条都带出口。 |
| `cli/verbs/check/self.mjs` | cli/verbs/check/self.mjs：只对 deed 自己成立的那几条（维护者自检，不进入用户项目体检）。 |
| `cli/verbs/check/shared.mjs` | cli/verbs/check/shared.mjs：体检的几个动作共用的一小截——那一列符号、诊断分组那一屏、账本读不动时的那句。 |
| `cli/verbs/claim.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/delegate.mjs` | delegate: 把当前接收交付的那一段里的几条活交给一个 worker。 |
| `cli/verbs/delegate/candidates.mjs` | cli/verbs/delegate/candidates.mjs：这一段里哪些活能交给 worker——指名的按号取，没指名的取没领的。 |
| `cli/verbs/delegate/package.mjs` | cli/verbs/delegate/package.mjs：--prompt 与 --spawn 这一路——先拒绝，再把任务包交出去。 |
| `cli/verbs/delegate/prompt.mjs` | cli/verbs/delegate/prompt.mjs：任务包那一段文字——它是 worker 拿到的全部上下文，写给一个没有本会话记忆的人。 |
| `cli/verbs/delegate/shared.mjs` | cli/verbs/delegate/shared.mjs：派活那几条路共用的一小截——工作区是不是多人、用哪份档案、一条活印成什么样。 |
| `cli/verbs/delegate/show.mjs` | cli/verbs/delegate/show.mjs：只读的两屏——--json 给机器读的那一份，和给人看的协调屏。 |
| `cli/verbs/delegate/stage.mjs` | cli/verbs/delegate/stage.mjs：--spawn 那一半——把任务包写进适配器的队列，等它来取。 |
| `cli/verbs/deliver.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/deliver/area.mjs` | cli/verbs/deliver/area.mjs：这次到底动了哪些字节——拍一个检查点，剥掉别人交过的，再判有没有越界。 |
| `cli/verbs/deliver/land.mjs` | cli/verbs/deliver/land.mjs：记账那一笔与三行回执——谁交的、动了哪些路径、干了什么、范围从哪起步。 |
| `cli/verbs/deliver/own.mjs` | cli/verbs/deliver/own.mjs：这一条能不能由他来交——没领、被别人领走、已不在未做状态、段已收，各一句拒绝。 |
| `cli/verbs/deliver/ran.mjs` | cli/verbs/deliver/ran.mjs：--run 与 --expect-exit——先认这两个开关，再真跑一次（或被复用），再过那道闸。 |
| `cli/verbs/diff.mjs` | cli/verbs/diff.mjs：一条条目到底动了什么——逐行，从 git 现取。 |
| `cli/verbs/goal.mjs` | goal: 会话的目标句——一句话，能被签收判成「过去了」。可改，每次改写留一笔。 |
| `cli/verbs/hook.mjs` | hook：把体检挂到 git 的提交前门上（deed hook / deed hook install [--all] / deed hook uninstall）。 |
| `cli/verbs/hub.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/hub/hint.mjs` | cli/verbs/hub/hint.mjs：什么开关都没给时说的那几句——入口已经并进 deed panel 了。 |
| `cli/verbs/hub/json.mjs` | cli/verbs/hub/json.mjs：--json。给脚本的那一份：地址、端口、pid、项目清单。 |
| `cli/verbs/hub/now.mjs` | cli/verbs/hub/now.mjs：hub 现在在不在——在就报它，不在就起来一个。 |
| `cli/verbs/hub/port.mjs` | cli/verbs/hub/port.mjs：端口怎么认——两支各有一个默认（前台用默认号，其余按登记的那个号）。 |
| `cli/verbs/hub/restart.mjs` | cli/verbs/hub/restart.mjs：--restart。换号重启；号没被采纳就把原因原样交回去。 |
| `cli/verbs/hub/run.mjs` | cli/verbs/hub/run.mjs：默认那一支。已经在跑就报它，没在跑就起一个，再说清有哪几个项目。 |
| `cli/verbs/hub/serve.mjs` | cli/verbs/hub/serve.mjs：--serve。前台跑一个入口，出错的话原样印出来、退出码非零。 |
| `cli/verbs/hub/stop.mjs` | cli/verbs/hub/stop.mjs：--stop。停了就说停在哪一格；本来没在跑也照实说。 |
| `cli/verbs/init.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/map.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/mechanism.mjs` | mechanism: 看机制清单，或安装、启停、迁移一条。状态只写进账本（mechanism.change），不读磁盘投影。 |
| `cli/verbs/mechanism/graph.mjs` | cli/verbs/mechanism/graph.mjs：机制图谱——按层排开、依赖、装配顺序与问题；--json 给机器读。 |
| `cli/verbs/mechanism/install.mjs` | cli/verbs/mechanism/install.mjs：把一条机制装回来（只写账本，装上之后还要 enable 才生效）。 |
| `cli/verbs/mechanism/list.mjs` | cli/verbs/mechanism/list.mjs：只读的清单——每条机制在不在、启没启用、默认是什么。 |
| `cli/verbs/mechanism/migrate.mjs` | cli/verbs/mechanism/migrate.mjs：把一条机制挪到这一版的规则上，账本里记下从哪一版到哪一版。 |
| `cli/verbs/mechanism/run.mjs` | cli/verbs/mechanism/run.mjs：跑一次带执行器的那类机制。输入是 --input 的 JSON，端口由这一台机器给。 |
| `cli/verbs/mechanism/shared.mjs` | cli/verbs/mechanism/shared.mjs：机制那七个动作共用的一小截——先认卡，再把一条 mechanism.change 记进账本。 |
| `cli/verbs/mechanism/toggle.mjs` | cli/verbs/mechanism/toggle.mjs：启用与停用——同一段顺序，靠 action 区分；停用带 --force 会连带它撑着的那些。 |
| `cli/verbs/mechanism/uninstall.mjs` | cli/verbs/mechanism/uninstall.mjs：卸下一条机制——还在启用就先让它停用，旧事件照旧可读。 |
| `cli/verbs/memo.mjs` | memo: 随手记一条，攒在 .deed/memo.md；做完手头这件再统一处置（D69）。 |
| `cli/verbs/open.mjs` | open: 开一份新档案，并把焦点移过去。 |
| `cli/verbs/open/create.mjs` | cli/verbs/open/create.mjs：把这一份写进账本，建目录，报出编号与位置。 |
| `cli/verbs/open/goal.mjs` | cli/verbs/open/goal.mjs：开档时一起写下的目标句——第二笔事件，指向刚开出来的那个号。 |
| `cli/verbs/open/target.mjs` | cli/verbs/open/target.mjs：这一期归哪个计划段——开档之前只有这一件事要问。 |
| `cli/verbs/panel.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/phase.mjs` | phase: 整体计划里的一个计划段。它只是容器：有编号、标题与依赖； |
| `cli/verbs/plan.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/project.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/projects.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/release.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/reply.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/review.mjs` | cli/verbs/review.mjs |
| `cli/verbs/review/due.mjs` | cli/verbs/review/due.mjs：宿主插件问这一句——只读，一行 JSON。没有活时印 {"kind":null}。 |
| `cli/verbs/review/log.mjs` | cli/verbs/review/log.mjs：结论记账。pass／fail／skip 的字段差别只在 results 与 why，落的仍是同一条 review.log。 |
| `cli/verbs/review/prepare.mjs` | cli/verbs/review/prepare.mjs：这一次针对哪几段，每一段的 plan 是什么——每一段都算完才出门。 |
| `cli/verbs/review/rebut.mjs` | cli/verbs/review/rebut.mjs：解释。只记一句，不改判定，也不重画清单（下一份清单自己会把它印出来）。 |
| `cli/verbs/review/redraw.mjs` | cli/verbs/review/redraw.mjs：结论一落，这一段的样子就变了——清单是账本画出来的。 |
| `cli/verbs/review/sheet.mjs` | cli/verbs/review/sheet.mjs：出一份段清单——清单（审什么）、角色包（怎么审）、结论文件（改哪一份）。 |
| `cli/verbs/review/withdraw.mjs` | cli/verbs/review/withdraw.mjs：撤回一份还没被回答的清单——这一段回到执行态。 |
| `cli/verbs/roadmap.mjs` | roadmap: 整体计划——项目目标与计划段。期只在这条计划里工作；计划段是容器。 |
| `cli/verbs/roadmap/advice.mjs` | cli/verbs/roadmap/advice.mjs：这张表底下那一句——还能开一期、在等依赖、还是该先加一段。 |
| `cli/verbs/roadmap/json.mjs` | cli/verbs/roadmap/json.mjs：给脚本的那一份——每条计划段四个字段，不多说一句。 |
| `cli/verbs/roadmap/line.mjs` | cli/verbs/roadmap/line.mjs：计划段那一行——「已完成」是算出来的（这一段下面的期都关了）， |
| `cli/verbs/roadmap/set.mjs` | cli/verbs/roadmap/set.mjs：换掉整体目标句——它是项目的根，改它要写理由。 |
| `cli/verbs/roadmap/view.mjs` | cli/verbs/roadmap/view.mjs：这条计划此刻长什么样——只读，一行一个计划段。 |
| `cli/verbs/say.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/serve.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/session.mjs` | 会话：档案库的概览，以及「给这一期起名字 / 换焦点」这两件事。 |
| `cli/verbs/session/focus.mjs` | cli/verbs/session/focus.mjs：焦点。同时只有一份；归档的也能指回来，指回来就是接着用它。 |
| `cli/verbs/session/id.mjs` | cli/verbs/session/id.mjs：号长什么样（S01 这种自己就能定位一份档案），以及「这一份是谁」。 |
| `cli/verbs/session/overview.mjs` | cli/verbs/session/overview.mjs：档案库概览——活跃、等签收、归档三段，最后一行说焦点是谁。 |
| `cli/verbs/session/rename.mjs` | cli/verbs/session/rename.mjs：名字。档案靠它被检索，不是靠编号。 |
| `cli/verbs/settings.mjs` | settings: 这个工作区的开关——现在各是什么、改它敲哪条命令、改完落在哪里。 |
| `cli/verbs/settings/change.mjs` | cli/verbs/settings/change.mjs：一格新的值——账本里那一格的键、旧值、新值，外加印给人看的旧值/新值。 |
| `cli/verbs/settings/config.mjs` | cli/verbs/settings/config.mjs：设置的几格在账本里怎么补默认值、盘上那份镜像怎么写、值怎么印给人看。 |
| `cli/verbs/settings/show.mjs` | cli/verbs/settings/show.mjs：只读那一屏——每格一行「键 · 现在的值 · 改它会怎样」，下一行是能照抄的命令。 |
| `cli/verbs/settings/write.mjs` | cli/verbs/settings/write.mjs：改一格——先拒绝（值不对、没写理由），再落一条 config.change，最后写盘上那份镜像。 |
| `cli/verbs/sign.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/sign/by-agent.mjs` | cli/verbs/sign/by-agent.mjs：这个工作区把签收交给了 agent（deed settings sign agent）。 |
| `cli/verbs/sign/deny.mjs` | cli/verbs/sign/deny.mjs：既没有 --force、也没有 --shelve，工作区也没把签收交给 agent——这句话就是全部。 |
| `cli/verbs/sign/forced.mjs` | cli/verbs/sign/forced.mjs：--force。当事人明确开口时代签一次：先提醒（要 --yes），再记 forced:true。 |
| `cli/verbs/sign/next.mjs` | cli/verbs/sign/next.mjs：三支签收都要问同一件事——归档开着、并且确有下一期时，把它追加在同一批事件里。 |
| `cli/verbs/sign/shelve.mjs` | cli/verbs/sign/shelve.mjs：--shelve。不签收、也不再往里加活：账本上只留那一行理由。 |
| `cli/verbs/sign/title.mjs` | cli/verbs/sign/title.mjs：账本上这一期叫什么——没定名就用目标句，连目标都没有就照实写。 |
| `cli/verbs/state.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/submit.mjs` | （没有首句：补一句它回答什么） |
| `cli/verbs/submit/apply.mjs` | cli/verbs/submit/apply.mjs：记账这一笔。签收只是归档：往归档的档案里接着加活是允许的， |
| `cli/verbs/submit/batch.mjs` | cli/verbs/submit/batch.mjs：真跑、真记、记完接着说——三段按顺序，判断都不在这里。 |
| `cli/verbs/submit/claiming.mjs` | cli/verbs/submit/claiming.mjs：这一次真交的那几条，拿今天跑出来的数当场核一遍。 |
| `cli/verbs/submit/empty.mjs` | cli/verbs/submit/empty.mjs：账本一个字没写的那一批——要么没改动，要么清单落后于账本。 |
| `cli/verbs/submit/land.mjs` | cli/verbs/submit/land.mjs：记完之后的三件事——清单按账本重画、核对结果说出来、下一步念一处。 |
| `cli/verbs/submit/opts.mjs` | cli/verbs/submit/opts.mjs：--run、--expect-exit、--check 三个开关怎么说——拒绝都在这里说，记账不碰。 |
| `cli/verbs/submit/prepare.mjs` | cli/verbs/submit/prepare.mjs：清单这一面——先有清单（没有就现写一份草稿），再看它能不能整个落下去。 |
| `cli/verbs/task.mjs` | task：条目的写操作。命令面是主入口，`tasks.md` 是同步出来的视图（第 60 版起）。 |
| `cli/verbs/task/add.mjs` | cli/verbs/task/add.mjs：新增一条。领号、进这一段、把起点检查点记下来，然后重画清单。 |
| `cli/verbs/task/done.mjs` | cli/verbs/task/done.mjs：交这一条。量范围与记账的形状在 measure.mjs，这里只做顺序与拒绝。 |
| `cli/verbs/task/edits.mjs` | cli/verbs/task/edits.mjs：改标准、改标题——为什么要改必须写，因为标准是别人判你的依据。 |
| `cli/verbs/task/measure.mjs` | cli/verbs/task/measure.mjs：一条交付到底动了什么，以及「这批改动是不是别人的」。 |
| `cli/verbs/task/moves.mjs` | cli/verbs/task/moves.mjs：撤回、延后、放弃——三条都落一条事件、都要写理由。 |
| `cli/verbs/task/order.mjs` | cli/verbs/task/order.mjs：同段里谁先做。它只决定印出来的顺序，不进门也不进结论。 |
| `cli/verbs/task/record.mjs` | cli/verbs/task/record.mjs：一条 task.done 事件怎么拼——谁交的、交了哪句话、动了哪些路径。 |
| `cli/verbs/task/shared.mjs` | cli/verbs/task/shared.mjs：条目那七个动作共用的一小截——重画清单、新条目落哪一段、交付回执那一句。 |
| `cli/verbs/task/show.mjs` | cli/verbs/task/show.mjs：只读地看一条（或这一段）——不写账本，也不重画清单。 |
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
| `core/events/decide/decision.mjs` | events/decide/decision: 四格那一条事件的头几问——哪一版才有它、落进哪一格、谁写的。 |
| `core/events/decide/targets.mjs` | events/decide/targets: 每一格各自要交代什么——已定带凭什么与反例，未定带卡在哪，已否带重提的条件。 |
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
| `core/events/roadmap/phase-add.mjs` | events/roadmap/phase-add: 加一个计划段——编号、标题、依赖；它的状态由挂在它下面的期算。 |
| `core/events/roadmap/phase-change.mjs` | events/roadmap/phase-change: 改一个计划段——只改标题或依赖，改什么都要写为什么、谁改的。 |
| `core/events/roadmap/set.mjs` | events/roadmap/set: 整体计划的目标句——跨期的那个大目标，期只在这之下的某一段里工作。 |
| `core/events/roadmap/shape.mjs` | events/roadmap/shape: 计划段的写法——编号的形状、字段的清单，以及三条事件共用的两句拒绝。 |
| `core/events/segment.mjs` | events/segment: 段的排与开；judge.* 那两种结局只为旧账本留着——第 51 版起写者被拒（§17.3）。 |
| `core/events/session.mjs` | events/session: 一期怎么开、怎么结束；项目声明与审查设置的改动也在这里。 |
| `core/events/session/config.mjs` | events/session/config: 一条设置从什么改成什么、为什么改——设置不是第二份事实，它也是账本里的行。 |
| `core/events/session/name.mjs` | events/session/name: 一期叫什么（给检索用），以及它那一句能被判成过去了的目标。 |
| `core/events/session/open.mjs` | events/session/open: 开一份档案、把焦点指到它——一期从哪里开始，同时只有一份焦点。 |
| `core/events/session/sign.mjs` | events/session/sign: 这一期怎么收场——签收（谁、从哪按的）与搁下（为什么不做）。 |
| `core/events/shape.mjs` | events/shape: 事件行的形状——含义版本表、写者版本、校验用的小工具。 |
| `core/events/talk.mjs` | events/talk: 谁说了什么。turn 是人开口的那一轮，reply 是我这一侧的原话，point 是从原文里挑出来的要点。 |
| `core/events/talk/point.mjs` | events/talk/point: 从原文里挑出来的要点——只读，要点那一层撤了，命令面不再产生。 |
| `core/events/talk/reply.mjs` | events/talk/reply: 我这一侧说的那句原话——它不参与规则，只让「当时各自说了什么」在账本上成对。 |
| `core/events/talk/turn.mjs` | events/talk/turn: 人开口的那一轮——谁说的、说了什么、从哪条通道到的。 |
| `core/events/topic.mjs` | events/topic: 议题的三种行——创建、确认成立、确认出口。 |
| `core/events/work-bytes.mjs` | events/work-bytes: 交付带着哪些文件——一段路径清单，没有别的了。 |
| `core/events/work-claim.mjs` | events/work-claim: 一条活由哪个 worker 领走、什么时候放开。 |
| `core/events/work-done.mjs` | events/work-done: 交付这一行本身——谁交的、凭的什么、属于哪一批；以及撤回、延后、放弃。 |
| `core/events/work-done/checkpoint.mjs` | events/work-done/checkpoint: 交付那一刻拍下的两个形状——批（同一刻的几条）与检查点（两个 sha 之间的范围）。 |
| `core/events/work-done/done.mjs` | events/work-done/done: 一条交付本身——谁交的、凭的什么、属于哪一批、指着什么。 |
| `core/events/work-done/moves.mjs` | events/work-done/moves: 交付之后的三种收场——撤回、延后、放弃。 |
| `core/events/work-done/points.mjs` | events/work-done/points: 一条交付指着什么——答案只有一份，命令行与重放问的是同一个函数。 |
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
| `core/facts/roadmap/graph.mjs` | facts/roadmap/graph: 计划段这张图怎么查——按号取一段、它的标签，以及依赖成不成环。 |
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
| `core/replay/reducers/session/close.mjs` | replay/reducers/session/close: 这一期怎么收场——签收（带着谁、从哪按的）与搁下（带着为什么）。 |
| `core/replay/reducers/session/config.mjs` | replay/reducers/session/config: 设置的改动、这一期的名字与目标句——写下去的都是账本里的事实。 |
| `core/replay/reducers/session/open.mjs` | replay/reducers/session/open: 开一份档案、把焦点指到它——一期从哪里开始，同时只有一份焦点。 |
| `core/replay/reducers/session/project.mjs` | replay/reducers/session/project: 项目声明——工作区可以是项目，也可以只是干活的地方。 |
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
| `test/hook.test.mjs` | 提交门：deed check --gate 与 deed hook（.git/hooks/pre-commit）。 |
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
