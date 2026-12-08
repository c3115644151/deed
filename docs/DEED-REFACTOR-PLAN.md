# deed L2 插件化重构计划

> 目标：内核 + 可装配机制宿主。行为不退化，现有账本仍可读。不提交、不推送，除非用户明确要求。

## 0. 基线

- 当前全量测试 376/376 通过。
- 机制注册表 10 条：session、plan、delivery、review、sign、archive、prompt、checks、panel、adapter。
- 已知缺口：机制仍是编译进核心的静态 import；没有宿主端口、动态装配、停用与迁移；节点词汇与能力端口未成接口。

## 1. 内核边界 v0

只立边界，不迁移业务。

| 内核件 | 责任 | 不做 |
|---|---|---|
| 账本 | 追加、读取、锁 | 不解释会话 |
| 事件封套 | id、at、v、w、形状校验 | 不判断业务 |
| 重放 | 从事件折出 doc；按注册顺序归约 | 不读盘、不读时钟 |
| 写入闸 | 唯一追加点；调用者身份 | 不替机制做决定 |
| 插件宿主 | 清单、依赖排序、冲突、启停、迁移 | 不写业务规则 |
| 节点词汇 | 流程内动作与流程外事件的稳定 id | 不绑具体命令 |
| 能力端口 | fs / git / proc / clock / net 的宿主接口 | 不直接暴露 internals |
| 观察底座 | state / check 的事实读取 | 不藏后门 |

验收：这八样有明确文件位置；判定层不 import fs/proc/clock；旧事件仍可读。

## 2. 插件宿主

每条机制一张清单：id、namespace、version、tier、default、requires、owns（question/nodes/events/prompts/commands）、extends、lifecycle、fallback、evidence、cost。

宿主必须能：

1. 按依赖排序装配；
2. 检测同一问题域/节点的未声明重叠并拒绝；
3. 计算停用闭包；
4. 保存启停状态；
5. 版本迁移：旧事件按写入时的读取方式；
6. 单独测试一条插件，不必整系统跑。

验收：新增 test/kernel.test.mjs 与 test/plugin-lifecycle.test.mjs；一条玩具插件可 install → enable → trigger → disable → 旧事件仍读 → uninstall。

## 3. 机制迁移顺序

行为冻结，不夹带新功能。每次只迁一条，迁完全量测试。

1. prompt（薄，验证节点注入）
2. review（复杂，验证流程外机制、可停用、签收不受影响）
3. session
4. plan
5. delivery
6. sign
7. archive
8. checks
9. panel
10. adapter

每条迁移的完成标准：清单字段齐；依赖不与 tier 冲突；有自己的读者与写入；旧行仍读；相关测试绿。

## 4. 停用与失败

- 停用 flow 机制前先报闭包；有依赖在跑就拒绝或要求显式强制。
- 停用 review：签收照常，旧结论照读。
- 插件异常：钩子吞掉，不把主流程带下来；错误写日志。
- 缺执行者：state 明说，手动入口在 fallback。

## 5. 文档与图

- 本计划与 docs/DEED-MECHANISM-BLUEPRINT.md 同步。
- deed-mechanism skill 与本计划保持一致。
- 架构图新增内核/插件分界；节点词汇单独一节。

## 6. 验收

1. 全量 npm test 绿。
2. 内核边界测试与插件生命周期测试绿。
3. deed check --mechanisms 能报 tier、依赖、冲突、停用闭包。
4. review 停用后签收仍能走。
5. 依赖方向测试通过：core → {}；lib → core；board → {core,lib}；cli → {core,lib,board}；插件不直接 import 内核内部。
6. 文档、skill、架构图同步。

## 7. 不做

- 不做宿主模式与应用模式的能力（工具边界、起停 agent、多 agent 调度）。
- 不接第三方插件生态、沙箱、权限、成本控制。
- 不改对外发布流程；不提交、不推送。

## 8. 回退

每一步以当前绿基线为对照；任何一步全量测试不绿，先回退该步，不进入下一步。
## 进展

- 2026-12-08：机制卡扩到 10 条，每张带 tier、default、requires、owns；新增 core/mechanisms/host.mjs，能算依赖顺序、冲突、缺失依赖与影响闭包；deed check --mechanisms 现在显示 tier 与装配顺序。机制测试 10/10。
- 2026-12-08：新增 deed mechanism（列清单、install、uninstall、enable、disable、migrate、--force 闭包）；安装、启停与迁移都写成 mechanism.change 事件，状态从账本读；适配器的审查与提示注入已按启用状态判断。
- 2026-12-08：新增分层依赖测试，core 不得引用 lib/cli/board，lib 不得引用 cli/board，adapters 不得引用 cli；内核边界开始有可验证的线。全量 383/383 绿（328s）。
- 2026-12-08：机制卡从代码移进 `core/mechanisms/cards/*.json`；加载器读目录并支持 `DEED_MECHANISMS` 外部目录追加，重复 id 与坏卡直接拒绝。机制测试 13/13。`deed check --mechanisms` 会给外部卡标出 source。清单只声明机制，执行器仍在核心。全量 386/386 绿（345s）。
- 2026-12-08：架构图按“内核薄，插件可装”重出：内核八样、插件十条、JSON 清单、生命周期与两条边界分开画；archify 四门 pass。
- 2026-12-08：补生命周期缺口：未安装的机制不能直接 enable，先 `install` 再 `enable`；生命周期测试覆盖。全量 386/386 绿（342s）。本地 deploy 同步 ✓，安装副本 10 张 JSON 卡都在。
- 2026-12-08：外部卡可携带执行器：`core/mechanisms/executor.mjs` 只在本卡目录内装载模块；`deed mechanism run <id>` 能跑一次，内置卡无执行器时明确拒绝。机制测试 17/17；生命周期 3/3；全量 389/389 绿（339s）。
- 2026-12-08：prompt 成为第一条迁进执行器的内置机制：逻辑移到 `core/mechanisms/executors/prompt.mjs`，卡上声明 executor，适配器与测试改从执行器入口取；旧 `core/policy/prompt/registry.mjs` 已删。`deed mechanism run prompt` 可跑。机制测试 18/18；生命周期 3/3；适配器 17/17；全量 389/389 绿（346s）。未完成：
- 2026-12-08：新增 `deed mechanism graph`：从卡直接出节点、依赖边、启用状态与装配顺序，`--json` 给机器读；机制测试 19/19；全量 390/390 绿（334s）。
- 2026-12-08：review 的到期判定迁进 `core/mechanisms/executors/review.mjs`；卡上声明 executor，CLI 与测试改从执行器入口取，旧 `core/policy/review/due.mjs` 已删。`deed mechanism run review` 可跑。机制/生命周期/适配器/规则测试 48/48；全量 390/390 绿（334s）。
- 2026-12-08：checks 的登记表迁进 `core/mechanisms/executors/checks.mjs`；卡上声明 executor，CLI/项目状态/测试改从执行器入口取，旧 `core/checks.mjs` 已删。`deed mechanism run checks --input '{"all":true}'` 可跑。定向测试 52/52；全量 390/390 绿（335s）。
- 2026-12-08：新增事件派发 `core/mechanisms/execute.mjs`：按 trigger 命中、按启用状态过滤、跑卡上的执行器；没有执行器跳过，执行器抛错只记一条 error。机制测试 18/18（含两条派发用例）；全量 392/392 绿（338s）。
- 2026-12-08：archive 从“声明了没实现”变成真机制：执行器 `core/mechanisms/executors/archive.mjs` 给出下一期编号；CLI 签收/搁下与面板签收在 archive 启用时同批写 `session.open`，焦点移到新一期。生命周期 4/4；全量 393/393 绿（341s）。
- 2026-12-08：签收判定 `signGate` 迁进 `core/mechanisms/executors/sign.mjs`；卡上声明 executor，`core/policy/gates.mjs` 改从执行器入口取，旧 `core/policy/gates/sign.mjs` 已删。`deed mechanism run sign` 可跑。顺带修了执行器入口对 `input:null` 的处理。生命周期 4/4；全量 393/393 绿（342s）。
- 2026-12-08：`deed mechanism graph` 标出“未接执行器”；当前是 session、plan、delivery、panel、adapter 五条；全量 393/393 绿（389s）。
- 2026-12-08：plan 的清单草稿与解析迁进 `core/mechanisms/executors/plan.mjs`；卡上声明 executor，CLI 与测试改从执行器入口取，旧 `cli/plan.mjs` 已删。`deed mechanism run plan` 在有会话时返回清单文本。
- 2026-12-08：会话坐标 `policy/session` 迁进 `core/mechanisms/executors/session.mjs`；卡上声明 executor，policy、CLI、board、测试改从执行器入口取，旧 `core/policy/session.mjs` 已删。`deed mechanism run session` 返回当前期编号/名字/目标/阶段。节点词汇与能力端口定案：`core/mechanisms/nodes.mjs` 统一点号节点，`core/mechanisms/ports.mjs` 定契约、`lib/ports.mjs` 实现 fs/git/proc/clock；delivery 迁进执行器，经 `ports.git` 量范围；panel 与 adapter 固定为 surface/integration 入口，不再假装是决定机制。10 条机制全部落位，L2 到此为止。
- 2026-12-08：节点词表进审计，卡上 owns.nodes 越表即红；`deed mechanism graph` 给节点、依赖边、执行器/入口；全量 394/394 绿（403s）。
- 2026-12-09：L2 收尾提交并推送 `8e4721e`；全量 394/394（380s），部署副本同步到 8e4721e。
- 2026-12-09：执行缝定案：决定缝是同步纯函数，效果缝是异步执行器；不把流程动作改成事件派发。
- 2026-12-09：讨论域成为开段的前置：没有目标句，`submit` 不写进账本、不开段；目标成立时生成 `discuss/notes.md`。archive 默认开，签收同批开下一期；适配器在签收后把最新状态 followup 给 agent。
