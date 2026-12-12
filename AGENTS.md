# AGENTS

维护 deed 的入口。权威顺序：用户指令 > 本文件 > `docs/DESIGN.md` > `README.md`；代码与测试是事实。

## 这是什么

提出的是**机制驱动规范**（Mechanism-Driven Specification）：给 agent 的项目管理系统——讨论有焦点、执行有计划、验收有标准，每一步落在只追加的账本上，规则从账本算，下一步只有一处。它是被动的——只在 agent 与它交互时反应，反应的方向永远是「按项目管理的规矩往前走」。`docs/DESIGN.md` §1 是它的完整定义（含还没做的「项目记忆」方向）。

## 开发约定

- 行为先写 `docs/DESIGN.md`（唯一权威），再动代码。新增或改写一条机制前，先读 `deed-mechanism` skill，按七要素填卡。
- 零运行时依赖，Node ≥ 22 纯 ESM；层只往下依赖：`core → {}`、`lib → core`、`board → {core,lib}`、`cli → {core,lib,board}`。
- 写操作先重放后追加（`lib/store.mjs` 与 `cli/session/write.mjs`）；一切判断只在 `core/` 算，面板、命令与文档都不另立一份。
- 改完先 `npm run test:fast`：先对每个测试文件 `node --check`（28 个，两秒挡住语法错），再按 import 反推这一次真正会碰到的用例——实测改一个测试文件报 1/26、改一个 cli 文件报 4/26（跑完约 100 秒）、改 core 报 26/26（退回全量）。碰到太宽会自动退回全量。
- 全量 `npm test` 只在两种时候跑：发清单前、推送前。改面板真开一次页面看。数字要能复核。
- 改文件用定位替换，别整文件覆盖。结论靠验证，不靠叙述。
- 加动词三处一起改：`cli/spec.mjs`、`cli/verbs/<动词>.mjs`、`cli/deed.mjs`。

## 文档

`README.md`（对外入口）、`docs/DESIGN.md`（行为权威）、`docs/INSTALL.md`、`docs/PANEL.md`（面板内容权威）；辅助 `.deed/map.md`（文件地图，由首句注释生成，`deed map --write` 重出）、`docs/deed-architecture.html`（由 candidate.json 重出，别手改）。`adapters/` 是客户端适配器（DSH 一份），不属于 CLI 包、不进 npm 发布：它只调命令，不碰账本格式。架构图跟着代码走：层级职责、入口、依赖方向任一处变了，同一次提交里改 `docs/deed-architecture.candidate.json` 并重出 HTML（规矩见 `docs/README.md` 的「图的规矩」）。新增文档先问三条：哪一格的事实、谁读了会改变哪个动作、多久过期（见 `docs/README.md`）。过程材料不进仓库，只留结论。

## 边界

- 只写自己的 `.deed/`；宿主规则文件只读，缺规则只提示不代写。账本随工作区提交（不含密钥与隐私）。
- Shell 是 Windows PowerShell 5.1，跨平台命令用 node 直调。
- 推送是默认动作：一轮做完、测试全绿就 commit 并 push origin main，不用再问（2026-12 用户明确授权）。
- 发版、开源、发 npm 仍要用户明确同意。

## 记账

这个仓库自己也用 deed：`.deed/` 是账本，进度从 `deed state` / 面板读，不靠手写交接。给工作区的操作规则用 `deed init --print-agents` 打印，是否粘贴由仓库主人决定——deed 不替任何仓库写规则文件。
