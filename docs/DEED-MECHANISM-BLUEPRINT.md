# deed 机制蓝图（草案 · 试金石）

> 状态：讨论收敛稿。它不是实现契约，是接下来大型重构的试金石。任何与代码冲突之处，以代码为准；任何与用户后续决定冲突之处，以用户决定为准。

## 1. 从 init 开始已经确定的事实

- `init` 目前不跑体检。它只查四件硬事：node ≥ 22、git、自有仓库、git 身份；建 `.deed/config.json`、两条 `config.change`、`ledger/sessions/tmp`，不开档案。
- 体检有 13 条：workspace、shape、background、system-layers、file-size、registry、free-names、duplicates、state-owners、trash、ignored、areas、tree。默认只跑 4 条（workspace、ignored、duplicates、areas），其余标停用，`--all` 才跑。
- 两条工作区事实只在 `deed check --ledger` 里看：接入（AGENTS.md / CLAUDE.md 是否提 deed state）、心跳（宿主配置里是否含 deed say）。
- 已知缺陷：check 只在账本读不动时 exit 1，项目检查 fail 不改退出码；停用 9 条是噪音；接入/心跳不进体检。
- 待用户拍板的三项：init 是否开 S01；init 是否跑全量体检；13 条是否重组 + `--self` + 退出码。

## 2. 架构的五层与一条管道

- L1 契约：事件形状、版本、结论词表、拒绝码。
- L2 事实：events / replay / facts / fold；从账本折出 doc。
- L3 判定：policy / checks；回答下一步、门、签收条件、审查判定、体检。
- L4 应用：锁内 重放 → 校验 → 问闸 → 追加 → 副作用；唯一能拒、唯一追加。
- L5 接口：cli / board / adapters；只翻译，不判断。
- I/O（lib）只被 L4 / L5 调用；边界是存储与外部。

七条判断标准：依赖只向下；追加只有一处；判断只有一处；文本只在入口；形状只在契约；派生不写入磁盘；两个入口同一闸。

## 3. 会话状态与域

- 会话状态（客观生命周期）：进行中 / 待签收 / 已归档。
- 域（agent 正在其中做事）：讨论域 / 执行域 / 验收域。
- 没有第四种。`idle` 不是域，是"没有当前会话"的缺席；`archived` 是旧会话的生命周期，不是 agent 的状态。
- 归档之后：按设计应自动开一份新会话（无目标，讨论域，只记原文），焦点转过去。当前代码没有自动开，需补。
- 状态与域分开算：`statusOf` 只回答生命周期；`phaseOf` 只回答域。

## 4. 提示层

提示不是常驻说明，是事件触发的披露。每个提示回答三件事：现场、契约、可走的方向。

两类：

- 现场类：只描述客观事实与当前域，判断留给 agent。例：用户在非讨论域插话。
- 机制类：必须解释系统怎么运转、哪个直觉会撞上什么。例：审查在独立会话跑，不要挂命令等；签收只能人按。

规则：

- 一个事件最多一条提示；同一事件不重复注入。
- 提示由 core 判定（事件 + 当前域 + 是否有未完成段），adapter 只负责递。
- 不转述账本已有事实；不写"你应该做什么"。
- 提示词是机制的一部分，不是文案。

## 5. 机制解剖

机制 = 可观察的触发 → 一处判定 → 一条记录 → 一次反应 → 一条退化路径，外加依据。

七要素：

| 要素 | 必答 | 不合格信号 |
|---|---|---|
| 触发 | 什么事实启动？只发生一次、可观察、可重放？ | 轮询猜状态；同一事件触发多次 |
| 输入 | 判定读哪些事实？从账本折出还是读盘/时钟？ | 判定层读文件、读时钟 |
| 判定 | 谁回答哪个问题？返回结构还是文本？ | 多处各算一份；判定层拼命令 |
| 落点 | 写成哪条事件？形状归谁？ | 只改内存；形状散在调用方 |
| 反应 | 记录后发生什么？提示、下一步、副作用？ | 反应藏在钩子；不可重放 |
| 退化 | 执行者不在时谁能手动做同一件事？ | 静默跳过；失败看起来像"尚未到" |
| 依据 | 怎么知道它发生/没发生/发生错？ | 只有日志；state 看不见；无测试 |

十项判断：必要性、触发原生性、判定归属、记录与派生、文本归属、人的边界、退化路径、成本、可观测、迁移。详见 skill `deed-mechanism`。

## 6. 机制即插件：先纸面，后运行时

新增机制先填一张卡：

`id / version · trigger · reads · decides · writes · reacts · gate · fallback · evidence · cost`

规则：

1. 判定不写盘、不起进程、不拼文本；副作用只在应用层发生一次。
2. 一个判断只有一个所有者。
3. 没有退化路径与依据的，不算机制。
4. 先让每条机制有一页同样的卡；等第三条机制（如记忆）稳定后，再抽运行时注册表与加载器。

## 7. 审查与面板的定案

审查：

- 概念上只有两个触发时刻：段闭合、整段闭合（签收前）。
- 实现上：适配器用 `fs.watch` 盯账本目录，文件一变就 tick 一次；只有新事件里出现机制卡声明的事件（`segment.plan` / `task.done` / `review.brief` / `turn`）才问 `deed review --due`。不再每 4 秒轮询；另留 60 秒一次的兜底心跳，防 watch 在异常文件系统上漏事件。
- 结果只走账本：agent 在跑时不注入；空着才叫一次；agent 下次 state 能看到。
- 起审时注入一条机制类提示：审查在独立会话跑，不要挂命令等。
- 无执行者时 state 明说，agent 用宿主能力手动审并 `--submit`。
- 同一审查者：当前是尽力而为（hands 表 + label）；要么降级为"同一份清单只判一次"，要么把审查者身份记进账本。

面板：

- 已取消所有主动启动：适配器的 `ensurePanelSoon` / lastRoot 记忆 / 五分钟节流已删；CLI 的 `DEED_PANEL` 跟随也已删。
- 只由 `deed panel` 手动启动；agent 可代用户跑这一条命令。

## 8. 基础设现状与缺口

| 要素 | 现状 | 缺口 |
|---|---|---|
| 触发 | 事件类型注册；机制卡声明 trigger；适配器 `fs.watch` 账本，按 `mechanismsFor(events)` 过滤 | 无进程内事件总线；跨平台 watch 可靠性未长期验证 |
| 输入 | fold 从账本折出 doc；卡里声明 reads | reads 尚未被运行时使用 |
| 判定 | policy 纯函数；registry + dispatch 匹配；卡上声明 executor | 内置决定机制已接执行器；流程派发尚未全量走同一缝 |
| 落点 | record 唯一 append + 校验 | 事件形状仍散在各域 |
| 反应 | 适配器按机制触发起审查；`dispatchExecutors` 可按 trigger 跑卡上的执行器；面板已改为手动 | 内置流程尚未全部走这条派发；无幂等键、无 effect 记录 |
| 退化 | 卡里声明 fallback；命令自身仍有拒绝与提示 | 运行时尚未统一执行 fallback |
| 依据 | `deed check --mechanisms` 校验字段、事件类型、动词、依据文件；测试 6 条 | 无按机制分的 state 行与成本计量 |

提示层：`core/mechanisms/executors/prompt.mjs` 已有三条提示（interrupt / review-running / sign-ready），适配器已改用 interrupt；另外两条已声明，尚未在对应事件上递出。

## 9. 已完成与下一步

已完成：

1. 机制卡注册表 `core/mechanisms/registry.mjs`：内置 10 条卡是 `core/mechanisms/cards/*.json`；加载器读目录，并支持 `DEED_MECHANISMS` 指向的外部目录追加。
2. 完整性审计 `core/mechanisms/audit.mjs`，并由 `deed check --mechanisms` 暴露；校验字段、事件类型、fallback 动词、依据文件。
3. 事件匹配 `core/mechanisms/dispatch.mjs`；适配器用它过滤该不该问 due。
4. 提示、审查到期、体检登记、归档、签收判定、清单草稿、会话坐标分别在 `core/mechanisms/executors/{prompt,review,checks,archive,sign,plan,session}.mjs`。八张决定卡都声明 `executor`，旧入口已删；panel 与 adapter 声明各自入口。
5. 执行器装载 `core/mechanisms/executor.mjs`：卡可在机制目录内指向一个模块，`deed mechanism run <id>` 用它跑一次；路径越界、坏模块、缺导出都拒绝。提示、审查、体检已完成迁移。
6. 事件派发 `core/mechanisms/execute.mjs`：事件命中卡之后按启用状态跑执行器；没有执行器跳过，执行器抛错只记一条 error，不带垮宿主。
6. 面板全部改为手动：适配器与 CLI 的自动拉起都已删。

下一步：

1. 把每条机制的 decide / effect 接进单一执行缝，并用事件 id + 机制 id 幂等。
2. 用审查机制做第一条完整迁移：段闭合自动请求 → 起审 → 结论写入账本。
3. 归档后自动开新会话（archive 卡）。
4. 把 review-running / sign-ready 两条提示接到对应事件。
5. 全部测试与一次真实演示通过后，再谈记忆机制。

## 10. 本体与插件（定案）

机制作为插件，必须挂在一个不肯让出的本体上。本体不是功能，是让机制得以存在的那几样：

| 本体 | 不让的理由 |
|---|---|
| 账本文件、锁、append-only | 插件自己写盘，就不再只有一个事实源 |
| 事件封套：id、时间、版本、写入者 | 没有统一封套，重放与迁移无从谈起 |
| 重放引擎与 doc 装配顺序 | 插件只能注册归约，不能决定怎么折 |
| 单一写入闸与调用者身份 | 两扇闸就是两套真相 |
| 插件宿主：注册、依赖、冲突、生命周期 | 没有宿主，插件只是静态 import |
| 节点词汇与提示槽接口 | 节点名不统一，无法判断是否抢同一个点 |
| 最小 I/O 端口：文件、进程、时钟、git | 插件直接碰系统，隔离与回退不成立 |
| 观察底座：state / check 的事实读取 | 没有统一观察，插件就是黑盒 |

插件清单（随核心发货的内置插件）：会话生命周期、计划与交付、审查、签收、体检项、提示内容、命令面、面板、客户端适配器；未来：浏览器、记忆、自进化。

**当前深度**：L2 完成——机制卡已是 JSON 清单，内置 10 条，外部目录可追加；生命周期事件已能安装、启停、迁移；卡片可携带执行器，prompt、review、checks、archive、sign、plan、session、delivery 已完成迁移；panel 与 adapter 是 surface/integration 的入口，不是决定机制；节点词汇与能力端口已定案。

**已定案**：节点用点号命名空间；端口对象叫 `ports`，开 fs / git / proc / clock，net 现在不开；delivery 走执行器，panel 与 adapter 保留各自入口。除记忆与宿主模式外，这版插件化到此到此为止。


### 10.1 节点词汇与能力端口（已定案）

delivery、panel、adapter 三条各自落位：

- delivery 的决定要读 git 快照；执行器拿到 `ports.git`，不直接 import `lib`。
- panel 是 surface 入口，入口固定在 `board/serve.mjs`，不是决定机制。
- adapter 是 integration 入口，入口固定在 `adapters/dsh/index.js`，不是决定机制。

节点统一点号命名空间：`turn.start`、`turn.interrupt`、`plan.closed`、`delivery.check`、`delivery.recorded`、`review.launch`、`review.request`、`review.verdict`、`sign.ready`、`sign.request`、`sign.pressed`、`session.closed`、`session.archived`、`host.connected`、`panel.opened`。节点表在 `core/mechanisms/nodes.mjs`；卡上的 owns.nodes 只能从表里取。

**能力端口，定案：**

宿主调用执行器时把 `ports` 放进 input；执行器不 import `lib`。

| 端口 | 方法 |
|---|---|
| `ports.fs` | `read(path)` / `write(path, text)` / `exists(path)` / `list(dir)` |
| `ports.git` | `head(root)` / `tree(root, paths)` / `stat(from, to, paths)` |
| `ports.proc` | `run(argv, { cwd })` → `{ code, stdout, stderr }` |
| `ports.clock` | `now()` → ISO 字符串 |

net 现在不开：没有消费者的端口只会扩大插件能碰的面。需要时再按同一张表加。

## 11. 三种模式与嵌入模式的能力边界

deed 的长期演变方向：

| 模式 | deed 的位置 | 拥有的权力 |
|---|---|---|
| 嵌入模式（当前） | agent 工具箱里的一个 CLI | 只写自己的账本；只能约束走它这条路的动作 |
| 宿主模式 | 宿主里的治理插件 | 能看到会话与工具调用，能在节点注入提示、控闸 |
| 应用模式 | agent 之上的项目控制面 | 起停 agent、派任务、收事件、换人 |

当前只做嵌入模式。下面把它的边界写死，防止功能预期超过实际上限。

### 嵌入模式能做的

- 账本：追加、重放、折出事实、状态与下一步。
- 项目推进动作：计划、交付、审查、签收、搁下、检查。
- 写入闸：经过 deed 命令的动作，能不能写由 core 判；被拒的动作不写入账本。
- 人闸：签收由人在面板上按；agent 只在当事人明确要求时代签。
- 审查：在宿主提供子代理服务、适配器接上的前提下，出清单、起审查者、收结论。
- 提示：只在宿主适配器给的节点上注入（一轮开头、用户插话）；不是任意节点。
- 交接：下一个 agent 读 state 能接上；但前提是它愿意用 deed。

### 嵌入模式明确不做的

| 不做 | 为什么 | 归属 |
|---|---|---|
| 观察或拦截任意工具调用 | 宿主只给会话事件，没给 tool.before/after | 宿主模式 |
| 在工具边界注入提示（登录、验证码、下载确认） | 同上 | 宿主模式 |
| 起停、切换 agent 会话 | deed 是 agent 调用的工具，不是运行时 | 应用模式 |
| 多 agent 派活与调度 | 只有宿主给的审查子代理这一条 | 应用模式 |
| 代理 MCP / 网络 / 进程 / 凭据 | 没有能力端口，也不该由 CLI 接管 | 应用模式 |
| 保证 agent 一定遵守提示或闸 | agent 可以直接改文件、直接调工具 | 宿主/应用模式 |
| 跨会话自动生效的记忆与自进化 | 只能在会话结束时记候选；召回仍靠 agent 主动查 | 宿主/应用模式 |
| 沙箱、权限授予、成本控制 | 嵌入模式没有执行权 | 应用模式 |
| 后台常驻、无人值守 | 没有守护进程；面板手动起 | 应用模式 |

### 使用判断

一条需求该不该在嵌入模式做，先问三句：

1. 它是否只依赖 deed 自己的账本与命令？
2. 它是否只需要“建议”，不需要“保证”？
3. 它是否不需要看见或控制 agent 的工具调用与会话？

三句都是“是”，才属于嵌入模式。任何一句是“否”，记到宿主模式或应用模式，不在当前做。

## 12. 机制图谱与节点二分（定案）

机制不是平铺的一排，它们有层、有依赖。每条卡现在都写 `tier`、`default`、`requires`；装配按依赖排序，停用时按依赖闭包报出受影响者。

| tier | 含义 | 当前机制 |
|---|---|---|
| flow | 正式流程，缺了就断 | session、plan、delivery、sign |
| experimental | 实验阶段，可关，不挡主流 | review |
| optional | 可选增强 | archive、prompt、checks |
| surface | 界面入口 | panel |
| integration | 宿主接入 | adapter |

硬规则：

- 流程机制不得依赖 optional / experimental / surface / integration；审计会红。
- 依赖必须存在；成环即红。
- 任何机制都可停用；停用前先算出闭包。例：停 review 只影响 adapter；停 session 会影响 plan、delivery、review、sign、archive、prompt、panel、adapter。

### 节点分两种

**流程内动作**：由系统算出的下一步直接给出。

- 开一期、定方向、写清单、领活、交一条、签收、归档交接。

**流程外事件**：当前发生的事与系统算出的下一步不一致，才出现。

- 审查：段收尾后下一步本来是等待签收，审查是可选分叉；它有自己完整的一段流程，一旦启动，下一步暂时变成等待结论。
- 非讨论态插话。
- 待签收时用户又发消息。
- 失败、阻塞、外部中断。

节点的判断标准不是“deed 有哪些命令”，而是：**它是否改变下一步；它是流程本身，还是与流程不一致的事件。**

因此 review 不定位成内置插件，而是实验阶段的流程外机制；它可以被关掉，关掉后签收照走。这也回答“为什么当前机制要清晰可见”：只有先看清哪些是流程、哪些是分叉，未来加机制才不会把分叉误当主线。

### 完全插件化

目标定为 L2：内核 + 可装配宿主，不做 L1 的编译期内置收尾。**不留兼容层与保护性残余**；唯一保留的是账本事件的版本读取方式——旧行按写入时的含义读，这是历史契约，不是兼容垫片。

内核仍只留：账本、事件封套、重放、单一写入闸、插件宿主、节点词汇、能力端口、观察底座。

### 装配已落地

core/mechanisms/host.mjs 现在能：按 requires 排顺序、检测同一个问题域/节点/提示的重叠、报缺失依赖与影响闭包；deed check --mechanisms 会打印装配顺序。`deed mechanism graph` 直接从卡出图：节点、依赖边、启用状态、装配顺序、是否接执行器，`--json` 给机器读。节点词汇与能力端口已定案：`core/mechanisms/nodes.mjs` 与 `core/mechanisms/ports.mjs` 是契约，`lib/ports.mjs` 是实现。
