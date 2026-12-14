// 一个动词认哪些开关，只有这一处说。parse 拿它拒掉拼错的开关，帮助也拿它排版：
// 少了这份表，--digset 会被当成一句"没给 digest"，交付照落，记下的内容却是空的。
//
// usage 是给人看的那几行，按 HELP 原来的样子抄下来——帮助不再另写一份，从这里出。
export const SPEC = {
  open: {
    common: "--phase",
    flags: ["goal", "phase"],
    usage: [
      'deed open [--phase P1] [--goal "…"]   开一份新档案，并把焦点移过去（编号由账本给：S01、S02…）',
      "                 有进行中的计划段时默认用它；没有时用 --phase 指定下一个计划段",
    ],
  },
  roadmap: {
    flags: ["goal", "why", "json"],
    booleans: ["json"],
    usage: [
      'deed roadmap --goal "这个项目要做成什么"   整体计划的目标（跨期；改它要写 --why）',
      "deed roadmap                       只读：项目目标、各计划段与当前计划段",
      "deed roadmap --json                同一份整体计划的机器可读格式",
    ],
  },
  phase: {
    flags: ["title", "depends-on", "why"],
    usage: [
      'deed phase add P1 --title "…"   加一个计划段（可选 --depends-on P0）',
      'deed phase change P1 --title "…" --why "为什么"   改计划段的标题',
      'deed phase change P1 --depends-on P0 --why "为什么"   改依赖（--depends-on "" 清空）',
      "deed phase                      只读：列计划段（同 deed roadmap）",
    ],
  },
  init: {
    flags: ["print-agents", "force", "port", "why"],
    booleans: ["print-agents", "force"],
    usage: [
      'deed init --print-agents         打印一段可粘贴的 AGENTS.md 规则，不改工作区',
      "deed init [--port 7317]          接上这个工作区：查 node、git、身份，建 .deed/，记下设置",
      'deed init --force --port 7317 --why "为什么改"      收下磁盘上的设置，改动记进账本',
    ],
  },
  hook: {
    common: "install / uninstall",
    flags: ["all", "force"],
    booleans: ["all", "force"],
    usage: [
      "deed hook                      提交门装没装、它跑的是哪条命令",
      "deed hook install [--all]      往 .git/hooks/pre-commit 写一段：提交前跑 deed check --gate，红项拦住提交（--all 判 13 条全貌）",
      "deed hook uninstall            删掉 deed 写的那一份（不带 # deed gate 标记的不动）",
    ],
  },
  settings: {
    common: "--why",
    flags: ["why"],
    usage: [
      "deed settings                    只读：每一格开关现在是什么、改它敲哪条命令",
      'deed settings <键> <值> --why "为什么"   改一格：写进账本，并同步 .deed/config.json 镜像',
      "deed settings 不收机制开关：deed mechanism enable/disable <id>（deed mechanism 看清单）",
    ],
  },
  reply: {
    flags: ["session", "from"],
    usage: [
      'deed reply --from dsh:<会话>:<消息号>   记下我这一侧说的话：原文的另一半，文本从 stdin 读',
      "                 它不数轮次、不开会话、不进下一步；同一个消息号只记一次",
    ],
  },
  say: {
    flags: ["session", "from"],
    usage: [
      "deed say --from <宿主>:<会话>:<消息号> [--session S01]   原文入口：钩子交来一轮（原文走 stdin，记 via:\"hook\"，同号只记一次）",
      "                 没有钩子的工作区对话不进账本；agent 不替人记话，也不替人补记",
    ],
  },
  goal: {
    flags: ["session", "why"],
    usage: [
      'deed goal "一句话说清这件事做成什么样"   会话的目标句：签收拿它当尺子；可改，每次改写留一笔',
      "deed goal                       只读：报现在那一句",
    ],
  },
  // 三个动作并成一个动词：看档案、聚焦、起名字。旧写法在 deed.mjs 的 MOVED 里指过来。
  session: {
    common: "--name / S0x",
    flags: ["session", "name", "rename", "json"],
    booleans: ["json"],
    usage: [
      "deed session            档案库概览：活跃、等签收、归档三段，各带阶段与待办条目（--json 给机器读）",
      "deed session S02        把焦点移到这一份（归档的也能指回来，指回来就是接着写）",
      'deed session --name "一句话的档案名"   给焦点那一期起名字（四十字以内；再写一次就改名，旧名留在账本里）',
      'deed session S04 --name "…"          点名改哪一期',
    ],
  },
  memo: {
    flags: ["clear"],
    booleans: ["clear"],
    usage: [
      'deed memo "装不进本会话的一件事"   记一条：做完手头这件再统一处置',
      "deed memo            只读：现在有几条、是哪几条；--clear 清空",
    ],
  },

  claim: {
    flags: ["session", "worker", "paths"],
    usage: [
      'deed claim T1 --paths "core/a.mjs,test/a.test.mjs"   领走一条活（worker 由 DEED_WORKER 或 --worker 指明）',
      "                 同一份档案里，两条活不能同时领同一段路径",
    ],
  },
  release: {
    flags: ["session", "worker", "why"],
    usage: [
      'deed release T1 --why "为什么"      把还没交的一条活放回桌面：领取与路径范围一起作废',
    ],
  },
  deliver: {
    flags: ["session", "worker", "claim", "run", "expect-exit"],
    usage: [
      'deed deliver T1 --claim "跑了什么、结果几比几"   交付自己领的那一条；只写这一条，不碰清单',
      '          --run "<命令>"    先真跑一遍；红了就不记账',
      '          --run "<命令>" --expect-exit 3   验证失败路径的交付：这条命令要的就是退出 3',
    ],
  },
  plan: {
    flags: ["session", "redo"],
    usage: [
      "deed plan [--session S01]   这一期还没有清单时写一份（文件头印着能照抄的写法，改完 deed submit）",
      "          --redo            按账本重画现有那份（手改坏了的时候用：解析不了、交付行被删掉）",
    ],
  },
// 条目层的写操作（第 60 版）：命令是主入口，清单是同步视图。
  task: {
    common: "add / done / undo / defer / drop / criteria / title / reorder / show",
    flags: ["criteria", "background", "from", "claim", "run", "expect-exit", "why", "worker", "session", "title", "before", "json"],
    booleans: ["json"],
    usage: [
      'deed task add "标题" --criteria 期望：npm test => 129 pass   新增一条：领号、进这一段，清单跟着重画',
      'deed task done T3 --claim "跑了什么、结果几比几"   交这一条（可带 --run "命令"；文件范围由检查点量）',
      'deed task undo T3 --why "为什么撤回"   撤回最后一次交付；defer = 这一次不做，drop = 放弃',
      'deed task criteria T3 --criteria "…" --why "为什么改"   改标准；改标题同理：task title',
      'deed task reorder T3 1   同段里谁先做（只决定印出来的顺序，不进门也不进结论）；也可 --before T5',
      'deed task show T3   只看这一条：状态、标准、领走、交付、下一步（--json 给机器读）；不带号列这一段的全部',
      '          --background "…"  --from "第 3 轮"   新增时顺带写背景与来源',
      "清单 tasks.md 仍是同一份事实的视图：改它再 deed submit 一次记账，两条路落的是同一批事件",
    ],
  },
  submit: {
    common: "--check",
    flags: ["session", "run", "check", "expect-exit"],
    booleans: ["check"],
    usage: [
      'deed submit  [--run "<命令>"]   把清单上的改动一次记账（勾上=交付，取消勾=撤回，方框里写 ~ = 不做）',
      '                                            --run 先真跑一遍，把条数记进账本；记录里对不上就整批拒',
      '          --run "<命令>" --expect-exit 3   这一条要的就是退出 3（拒绝、--verify 的失败分支）；不是「非零都算过」',
      '          --check            只看清单这一面落不落得下去：一处说不通就把那几条一次印全，不记账、不跑命令',
      '       标准两种写法，挑得出来就该挑：期望：<命令> => <要看到的话> 是当场跑一遍（记账前真跑）；',
      '       看：<一个数、一句引号里的话> 是当场看得见的（屏上、文件里）。写不出能跑的命令时才用 看：。',
      '       这一条被别人领走时 submit 交不了（它读整份清单、带不了 worker 身份）：由领的人 deed deliver <编号> --worker <名字> --claim "…"',
    ],
  },
  review: {
    common: "--submit",
    flags: ["segment", "submit", "withdraw", "due", "rebut", "on", "why", "as"],
    repeat: ["segment"],
    booleans: ["submit", "withdraw", "due"],
    // 撤掉的开关不静默吞掉：写错了要指到结论文件，别让人以为结论已经落了。
    retired: {
      verdict: "结论写在结论文件（.deed/review/<段>-<时间戳>-answer.md）里，再 deed review --submit 记账",
      result: "逐条判定写在结论文件的「每条的判定」里，不再从命令上写",
      "result-all": "逐条判定写在结论文件的「每条的判定」里，不再从命令上写",
      rework: "要退回的条目由没达成的那几条推出来，写在结论文件的「每条的判定」里",
      finding: "补充意见写在结论文件的「补充」里",
      session: "--session 撤掉了：审哪一段用 --segment",
    },
    usage: [
      "deed review [--segment S01.1]          出一份清单、一份角色包与一份结论文件（记一条 review.brief）",
      "deed review [--segment S01.1] --submit 读结论文件、校验、记账；同时有几段在等结论时要写 --segment",
      "deed review --segment S01.1,S02.1    一次给几段出清单：先全查一遍，有一条不成立就一份都不出",
      "          --submit --as <名字>   记下是谁把结论记进账本的（默认 agent）；结论文件可以由别人写",
      'deed review --segment S01.1 --rebut R66 --on T71 --why "为什么这样做的"   执行者对着一条判定的解释：不改那条判定，下一次清单印在那一条下面',
      'deed review --segment S01.1 --withdraw --why "…"   撤回这份还没被回答的清单，这一段回到执行态',
      "deed review --due     只读：现在该谁审、清单与结论文件在哪，机器读的一行 JSON（宿主插件用它决定起不起审查者）",
      "                 结论写在 <清单名>-answer.md 里：结论：通过／不通过／跳过；每条的判定写在行尾",
      "                 通过要求每条达成；不通过要求至少一条没达成；跳过也要写一句为什么",
    ],
  },
  sign: {
    common: "--shelve / --force",
    flags: ["words", "title", "session", "why", "shelve", "force", "yes"],
    booleans: ["shelve", "force", "yes"],
    usage: [
      "deed sign     只回一句指路：签收由人打开面板按（deed panel）",
      'deed sign --force --words "当事人那句话" --yes      当事人明确让你代签时：替人签收，账本记 via:"cmd"、forced:true；不带 --yes 只提醒一次，不记账',
      'deed sign --shelve --why "为什么"      把这一期搁下：不签收，也不再往里加活，理由留在账本上',
    ],
  },
  state: {
    common: "--full / --session",
    flags: ["json", "session", "full"],
    booleans: ["json", "full"],
    usage: [
      "deed state",
      "deed state --full         连可空着的几项与维护面一起看：名字、速记、计划文档、项目体检、宿主钩子",
      "deed state --json         同一份判断的机器可读格式（宿主钩子按阶段决定要不要提醒）",
      "deed state --session S01  只看指定档案（协调者读汇总，不切 worker）",
    ],
  },
  // 体检层：只读。它回答"这个工作区还是不是一个项目、差哪几条"，
  // 不产生行动，也不挡三种状态。
  map: {
    flags: ["write"],
    booleans: ["write"],
    usage: [
      "deed map                 这份代码由哪些文件组成：每个文件的首句注释，排成表（只读）",
      "deed map --write         写进 .deed/map.md；体检里的「每个文件都在这份地图上」读的就是它",
    ],
  },
  check: {
    common: "--ledger / --gates / --all",
    flags: ["ledger", "gates", "all", "self", "json", "mechanisms", "govern", "start", "gate"],
    booleans: ["ledger", "gates", "all", "self", "json", "mechanisms", "start", "gate"],
    usage: [
      "deed check               项目诊断：按阻塞、债务、治理分组，每条带一个出口；只读",
      "deed check --all         完整的 13 条明细与通过数；维护者看全貌用",
      "deed check --self        只跑 deed 自己的结构自检（事件处理处、地图、依赖方向等）",
      "deed check --json        诊断的机器可读格式",
      "deed check --gate        提交前那道门：没有红项一声不吭（退出码 0），有红项印出来并退出码 1（配 --all/--self 换范围）",
      "deed check --ledger      账本能不能重放（逐行校验；坏了报哪一行哪一条，退出码 1）",
      "deed check --gates [名字…]   按账本里的 gates 顺序跑门，没过就退出码 1",
      "deed check --mechanisms  每张机制卡字段齐不齐（新机制没登记，这里就红）",
      "deed check --govern      把当前红项映射到治理入口（只打印，不改代码）；--govern <id> 看一个入口的目标、步骤与开始命令",
      "deed check --govern <id> --start   直接开一期治理会话并生成清单草稿",
    ],
  },
  mechanism: {
    flags: ["why", "force", "input", "json"],
    booleans: ["force", "json"],
    usage: [
      "deed mechanism                    看机制清单：tier、默认、当前启停",
      "deed mechanism install <id>       装回一条被卸下的机制（装上不启用）",
      "deed mechanism uninstall <id>     卸下一条机制；旧事件仍可读，先停用才能卸",
      "deed mechanism enable <id>        启用一条机制",
      "deed mechanism disable <id>       停用一条机制；有依赖在跑时先报闭包",
      "deed mechanism disable <id> --force   连同依赖一起停用",
      "deed mechanism migrate <id>       把这条机制的版本推到当前卡上的版本",
      'deed mechanism run <id> [--input "…"]   运行卡指向的执行器；只有卡上声明 executor 的机制能跑',
      "deed mechanism graph [--json]     看机制声明图：tier、依赖边、启用状态与装配问题",
    ],
  },
  delegate: {
    flags: ["json", "session", "task", "worker", "prompt", "spawn"],
    booleans: ["json", "prompt", "spawn"],
    usage: [
      "deed delegate                  协调者看当前接收交付的段里可派的活；只读，不派活",
      "deed delegate --task T1,T3 --worker W1 --prompt   生成一个 worker 的任务包（同一份档案）",
      "deed delegate --task T1,T3 --worker W1 --spawn    把任务包放到适配器的 worker 队列",
      "deed delegate --json           同一份清单的机器可读格式",
    ],
  },

  project: {
    flags: ["shape", "background", "layers", "parts", "extras", "area", "why"],
    usage: [
      'deed project --shape software      声明这个工作区是一个项目（形态决定启用哪些约束）',
      'deed project --background "是什么、为谁、不做什么"',
      'deed project --layers "core=core:|spine,app=cli:core+lib|channel"   格=目录：可依赖的格|类（类可省）',
      'deed project --parts "core/events|spine,core/policy|entity"  一层的类可以细分（子路径优先）',
      'deed project --extras "scripts,examples"           不在结构里的顶层目录，说清它们不参与',
      'deed project --area "core:source,test:test"         项目区：diff 只算这些路径（逗号连着一次写全——它整批替换现有的区，盘上没有的目录会被拒）',
          ],
  },
  diff: { flags: ["json"], booleans: ["json"], usage: ["deed diff T188  一条条目真正动过什么（逐行，从 git 现取）；--json 给路径与加减行数"] },
  serve: { flags: ["port"], usage: ["deed serve [--port 7317]"] },
  hub: {
    flags: ["port", "stop", "restart", "serve", "json"],
    booleans: ["stop", "restart", "serve", "json"],
    usage: [
      "deed hub                    入口的进程面：--serve 前台跑、--port <号> 换号、--restart 换代、--stop 停；默认那条路归 deed panel",
      "deed hub --stop            让 hub 退场",
      "deed hub --restart         在原端口换一代",
      "deed hub --port <号>       换一个端口",
    ],
  },
  projects: {
    flags: ["json"],
    booleans: ["json"],
    usage: [
      "deed projects              列出已登记的项目、状态与根目录",
      "deed projects add <path>   显式登记一个已接入 deed 的工作区",
      "deed projects remove <id>  从入口名单移除（不动那个工作区）",
      "deed projects --json       机器可读格式",
    ],
  },
  panel: {
    // 帮助里只点最常用的一个：--stop 被找过三次都没找到（deed help 只列动词）。
    common: "--stop / --restart",
    flags: ["stop", "restart"],
    booleans: ["stop", "restart"],
    usage: [
      "deed panel              登记这个工作区，确认入口站着，打印 /p/<id>/ 的地址（一格端口服务所有已登记项目）",
      "deed panel --restart    在同一格上换代：请旧的退场，号不变",
      "deed panel --stop       让入口退场（它服务的是所有已登记项目）",
      "                        只想看这一份账本、不起入口：deed serve --port <号>",
    ],
  },
};

// 命令按三种状态分组：讨论把不确定说清，执行把说清的做出来，验收判它过没过。
// 管理面是与状态无关的手（装、看、声明、起面板）。帮助与 ORDER 都从这一处出。
// 分组就是「现在要干的这一类事」，不是能力清单：每一组里的动词按用得上的先后排。
// 从前 goal 与 name 根本没进这张表，而 state 的下一步叫的就是 deed goal——
// 帮助里查不到、句子里却在喊，这是最贵的一种不一致。
export const GROUPS = [
  { title: "看 · 现在到哪一步", verbs: ["state", "session", "check", "diff"] },
  { title: "讨论 · 说清这一期做什么", verbs: ["goal", "reply"] },
  { title: "执行 · 把说清的做出来", verbs: ["plan", "task", "submit", "claim", "release", "deliver"] },
  { title: "验收 · 判它过没过", verbs: ["review", "sign"] },
  { title: "管 · 接上它、几个项目一起看", verbs: ["init", "settings", "hook", "open", "panel", "hub", "projects"] },
  { title: "维护 · 宿主与维护者用", verbs: ["roadmap", "phase", "delegate", "memo", "project", "map", "say", "mechanism"] },
];

export const ORDER = GROUPS.flatMap((one) => one.verbs);

export const HEAD = [
  "deed · 一个工作区的放行协议",
  "",
  "deed --version                   打印这个程序自己的版本",
  "deed state                       从这开始：它说这一步该谁动、做什么、敲哪条命令",
];

// 拼错的开关按最近的名字猜一次：写错一个字的人想知道是哪个字。
export function closest(name, pool) {
  const cost = (a, b) => {
    const row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i += 1) {
      let last = row[0];
      row[0] = i;
      for (let j = 1; j <= b.length; j += 1) {
        const keep = last + (a[i - 1] === b[j - 1] ? 0 : 1);
        last = row[j];
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, keep);
      }
    }
    return row[b.length];
  };
  let best = null;
  for (const one of pool) {
    const d = cost(name, one);
    if (d <= 2 && (best === null || d < best.d)) best = { name: one, d };
  }
  return best?.name ?? null;
}
