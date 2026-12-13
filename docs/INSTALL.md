# 装、接、升级、卸

deed 只有一个程序和一叠纯文本。装=让 `deed` 这个命令能在任意目录跑；接=在某个工作区里建一次 `.deed/`。
这两件事分开：**换程序不迁数据**，数据永远是工作区里的 `.deed/`。

## 需要什么

- Node ≥ 22（`package.json` 的 `engines`），纯 ESM，运行时零依赖。
- **git（硬前提）**：deed 量一次交付动了什么，靠的是 git 的对象——检查点就是一个 commit 对象，挂在 `refs/deed/ck/*`，不碰你的暂存区与历史。没有 git 就没有范围，`deed init` 会停在这一步并说清。
- **git 的身份**（`user.name` / `user.email`）：检查点要作者与提交者。这是 git 自己的事——deed 只检查它配没配，不替你写。
- 没有 npm 包（名字还没定），所以下面的装法都不来自 registry。

## 装上

三种，按运行方式选择。

### 一、就地用（最短）

```bash
git clone https://github.com/c3115644151/deed.git
cd deed && npm test          # 全量，确认这台机器上跑得动（约 3–4 分钟，只在第一次与发清单前跑）
                             # 并发固定为 4：每个用例都起真的 node 进程，默认的「核数-1」在 20 核机器上
                             # 会同时开 19 个测试进程，各自再起子进程——机器被抢空，也不更快
node cli/deed.mjs state      # 就地可用，不装任何东西
```

适合临时试用，或把它作为某个工作区的子目录（`tools/deed/`）。

### 二、装成全局命令（agent 常驻的机器推荐）

```bash
cd /path/to/deed
npm link                     # 之后在任意目录敲 deed
deed help
```

`npm link` 建的是符号链接：更新仓库就更新命令，不必重装。Windows 上需要管理员或开启开发者模式（建 symlink 的权限）。
**但拿 deed 管 deed 自己这个仓库时不要用这一条**：命令等于工作树，一次未提交的修改就能改变它给出的判断——见下面「自己管自己」。

### 三、拷一份进别人的仓库（vendor）

```bash
mkdir -p tools && cp -r /path/to/deed tools/deed
node tools/deed/cli/deed.mjs help        # 用相对路径调用，不占全局
```

适合「这个仓库自带它、clone 下来就能用」。代价是升级要手动同步（`git subtree pull` 或重新拷）。
不接管 `node_modules`、不写 `postinstall`、不需要构建步骤。

### 打一个包带走

```bash
npm pack                     # 产出 deed-0.8.0.tgz（private 只挡发布，不挡打包）
npm i -g ./deed-0.8.0.tgz    # 装到这台机器上
```

### 自己管自己（自托管）

这个仓库自己也用 deed，而它同时又是 deed 的源码：所以它用的那份命令必须是**装出来的复制件**，不能指回工作树——否则同一份文件既是被管的对象，又是在下判断的工具。

```bash
npm uninstall -g deed          # 先把软链摘掉（如果是 npm link 装的）
npm run deploy                 # 打包 → 装成复制件 → 写一张对账单（在 npm 的全局前缀下）
npm run deploy -- --check      # 只对账：装的是哪一版、哪条提交，工作树在哪、是否不同步
```

之后这个工作区里的 `deed`（init、认证、交付、审查）都跑这一份。**改完源码要重新 deploy**（版本跟着变），不然账本说的事和盘上跑的不是一回事；`deploy --check` 不同步时会印出两边的版本与提交。

换代只发生在一条条目收尾那一刻：改完 → 测试跑过 → 升版 → deploy → 用新装的这一份记这一条的交付。修工具的半途不换代，否则同一段里的判断会出自两个版本（每条事件都带着写它的版本 `w`）。

## 接进一个工作区

```bash
cd /path/to/your/repo
deed init
deed open --goal "从哪件事开始"
```

`deed` 把**当前目录**当工作区（往上找到 git 根或文件系统根为止）。`init` 只接钩子：查 node（≥22）、git 与 git 身份，在这个工作区里建

```
.deed/config.json                  设置的镜像（事实在账本里）
.deed/memo.md                      全局备忘：装不进当前这件事的，先记一条
.deed/ledger/global/2026-12.jsonl   全局账本（按月分片）：设置、开档、当前档案（deed session S02）、命名、治理入口
.deed/ledger/lock                  写锁，只在写的那一瞬间存在

deed open --goal "…" 之后才会出现档案那一份：
.deed/ledger/S01.jsonl             档案账本（一档一本）：原文、目标、段与条目、结论、签收
.deed/sessions/S01/                档案目录（定名后变成 S01--名字）
  discuss/notes.md                 速记：追这个目标的讨论过程
  discuss/plan.md                  计划文档（可选）
  execute/tasks.md                 清单：deed task 写账本后重画它；改它 + deed submit 记账
  accept/                          审查清单、角色包与结论文件（发出去时才有文件）
```

**不写**你的 `AGENTS.md`、**不改** `.gitignore`、**不装**任何 git 钩子。

`.deed/` 是这个工作区的历史，随工作区提交。`deed init` 会查一次它进没进版本库：没进就给一句 `git add .deed`，
被 `.gitignore` 挡住就说清是哪一行挡的——deed 不替你改那个文件。不提交，换机器或清理工作树时这份历史一起没。

可选参数：

| 参数 | 作用 |
| --- | --- |
| `--port 7317` | 这个工作区单独预览的端口（`deed serve` 用它）。入口的号记在 `~/.deed/hub.json`（默认 7318） |
| `--force --why "…"` | 收下磁盘上改过的设置；每次改动记进账本 |
| `--print-agents` | 只打印一段可粘贴的规则，不改工作区 |

### 已经接过一次之后

再 `init` 不会覆盖你改过的设置；改设置要 `--force` 加 `--why`：

```bash
deed init --force --port 7317 --why "换个端口"
```

为什么必填：**设置的每一次改动都进账本**，下一个人能看到是谁、什么时候、为什么改。
`.deed/config.json` 只是账本的镜像；手改文件不改任何判断（规则只读账本），`deed state` 会报「设置 文件与账本不一致」，
`deed init --force --why "…"` 是把它收进账本的唯一方式。

### 让 agent 知道规矩

```bash
deed init --print-agents
```

把输出原样粘进 `AGENTS.md`（或 `CLAUDE.md`）。deed 不替你写那个文件：它属于管理这个仓库的人。
没粘不报错，但 `deed check --ledger` 每次提一句「接入 · …」，`deed panel` 的页面顶上挂着同一句，直到有人写进去。

### 门（可选）

设置里的 `gates` 是一张「名字 → 命令数组」的表，`deed check --gates` 按顺序跑、第一条不过就停。
想用它结束提交，就在 `config.json` 里写，再用 `deed init --force --why "加门"` 记进账本：

```json
{ "gates": { "commit": ["npm test"] } }
```

## 升级

```bash
cd /path/to/deed && git pull && npm test
```

`npm link` 装的会立刻生效；vendor 的要重新拷；**自托管的那一份要重新 `npm pack` + `npm i -g`**，再核对 `deed --version`。升级前后都跑一次 `deed check --ledger`：

- **账本比 deed 新**（每条事件都记着事件含义的版本 `v` 与写它的版本 `w`，先比 `v`）：`state`／`check`／面板都说「升级 deed 就能读」。**别删也别挪**，那一行是有效事实，不是坏账。
- **deed 比账本新**：安全，事件类型只做加法，老事件照样折。

账本是纯文本，崩了也不丢：`.deed/ledger/` 下的纯文本可以直接 `git diff` 看，`deed check --ledger` 是唯一的核对手段。

## 卸

```bash
npm unlink -g deed        # 或删掉 vendor 的那份目录
```

`.deed/` 可以留着：它是这个工作区的历史。真要清掉，先用 `deed check --ledger` 确认账本仍可读（未签收不影响删除），再整目录删。
deed 没有守护进程、没有常驻的全局状态。入口只能手动起：`deed panel` 把这个工作区登记进 `~/.deed/hub.json` 并确认那一格站着（地址打在输出里），`deed panel --stop` 立即停，30 分钟没人连就自己退；它不随命令起，也不由客户端钩子拉起。它不写账本，也不占终端。一格端口服务所有已登记项目，所以第二个工作区敲 `deed panel` 只多一条 `/p/<id>/`，不另起进程；那一格被别的程序占着就明说，不换号。要端口固定、前台看日志、只看这一份账本，用 `deed serve --port 7317`。

## 常见故障

| 症状 | 原因与修法 |
| --- | --- |
| `deed: 未知事件：x`，且写着「账本比 deed 新」 | 账本是更新的 deed 写的。升级 deed，不要动那一行 |
| `deed check --ledger` 报「账本坏了 · 第 N 行」 | 那一行不是任何版本的 deed 写的。整行挪进 `.deed/ledger/rejected/`，并写下为什么 |
| `deed: 已经有进程在写`（等 10 秒后） | 另一个进程正持有锁。看 `.deed/ledger/lock` 里的 pid：进程还在就等，没了直接重跑 |
| 交付记下的文件后来又被改过 | 账本只记路径，它不会自己报「过期」。要看现在长什么样用 `deed diff <条目号>`；对不上就在清单里重新交一次，或在审查里点名退回 |
| `deed check --ledger` 报「对不上」 | 发出去那份清单或角色包被改过、丢了、或没被账本记过。另出一份、重新审 |
| `deed state` 报「设置 文件与账本不一致」 | `.deed/config.json` 被手改。用 `deed init --force --why "…"` 收进账本，或把文件改回去 |

## 它不碰的东西

CI 配置、issue tracker、PR 流程、你的 `.gitignore`、你的 `AGENTS.md`、平台账号。
deed 只写 `.deed/` 一个目录；量范围靠 git 检查点（临时 index + `write-tree`，不碰项目的暂存区与 HEAD），不在工作区里留第二份指纹。
