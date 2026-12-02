// 一个动词认哪些开关，只有这一处说。parse 拿它拒掉拼错的开关，帮助也拿它排版：
// 少了这份表，--digset 会被当成一句"没给 digest"，交付照落，记下的内容却是空的。
//
// usage 是给人看的那几行，按 HELP 原来的样子抄下来——帮助不再另写一份，从这里出。
export const SPEC = {
  init: {
    flags: ["print-agents", "force", "said", "review", "exempt", "port", "why"],
    booleans: ["print-agents", "force"],
    usage: [
      'deed init --print-agents         打印一段可粘贴的 AGENTS.md 规则，不改工作区',
      'deed init [--said "…"] [--review "src/**,…"] [--exempt "docs/**"] [--port 7317]',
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
      'deed say "…" [--session S01]   记下一轮：只记你和用户之间那一轮，said 是位置参数',
      "                 没有位置参数时读 stdin（钩子交来的原文走这条路：引号与换行不被拆坏）",
      'deed say --from dsh:<会话>:<消息号> [--session S01]   原文由宿主交来：记 via:"hook"，同一个消息号只记一次',
      '                 我自己的进展写进交付记录或结论，不记成轮次',
    ],
  },
  decide: {
    flags: ["why", "counter", "stuck", "revive", "main", "open", "reject", "overturn", "close", "session"],
    booleans: ["main", "open", "reject"],
    usage: [
      'deed decide "已经定下来的一句" --why "凭什么" --counter "什么情况下这条不成立"',
      "                 落进「已定」：凭什么与反例都要写，写空了的已定和未定没区别",
      'deed decide "这件事要定成什么" --main   改写主线（一句话；每次改写都留在账本上）',
      'deed decide "还没答案的问题" --open --stuck "卡在哪"   落进「未定」',
      'deed decide "试过的方案" --reject --why "为什么否" --revive "什么条件下可以重新提"',
      'deed decide --overturn D1 --why "…"     推翻一条已定（理由留在账本上）',
      "deed decide --close O1                  结掉一条未定（它不再是「还开着」）",
    ],
  },
  brief: {
    flags: ["session"],
    usage: [
      "deed brief [--session S01]   讨论定到哪了：主线、已定（凭什么/反例）、未定（卡在哪）、已否",
      "                 每轮开头读它，不读原文——四格几十行，原文在账本里按轮取",
    ],
  },
  topic: {
    flags: ["id", "title", "body", "establish", "release", "hold"],
    usage: [
      "deed topic …   这一层撤了：讨论的产物是四格，用 deed decide 与 deed brief",
    ],
  },
  plan: {
    flags: ["session", "redo"],
    usage: [
      "deed plan [--session S01]   这一期还没有清单时写一份（写法印在文件头部）",
      "          --redo            按账本重画现有那份（手改坏了的时候用：解析不了、交付行被删掉）",
    ],
  },
  submit: {
    flags: ["session", "run", "check"],
    booleans: ["check"],
    usage: [
      'deed submit  [--run "<命令>"]   把清单上的改动一次记账（勾上=交付，取消勾=撤回，~~=不做）',
      '                                            --run 先真跑一遍，把条数记进账本；记录里对不上就整批拒',
      '          --check            只看清单这一面落不落得下去：一处说不通就把那几条一次印全，不记账、不跑命令',
    ],
  },
  review: {
    flags: ["segment", "verdict", "finding", "result", "result-all", "rework", "why", "withdraw", "session", "all", "skip", "due", "rebut", "on"],
    repeat: ["finding", "result"],
    booleans: ["withdraw", "all", "skip", "due"],
    usage: [
      "deed review [--segment S01.1]          发审查清单与角色包（记一条 review.brief），打印两份路径",
      'deed review --segment S01.1 --rebut R66 --on T71 --why "为什么这样做的"   执行者对着一条判定的解释：不改那条判定，下一次清单印在那一条下面',
      'deed review --segment S01.1 --skip --why "…"   封一个免审段（没人审过，落款留着）',
      'deed review --segment S01.1 --verdict pass --result T1=met [--result T2=met]   审查通过：把这一段交回给用户判决',
      'deed review --segment S01.1 --verdict fail --rework T1,T2 --why "…" [--finding "…"]',
      "                 --result 逐条写判定（met／unmet／unknown:说明）；--result-all met 是这一句话的省写",
      "                 pass 要求这一段每条都判过：逐条写，或用 --result-all 统一说一句",
      "deed review --all              期审：各段都关了之后判这一期做成的样子",
      'deed review --all --verdict pass|fail [--rework S01.7] [--why "…"]   期审的结论；不合格点名的是段号',
      'deed review --segment S01.1 --withdraw --why "…"   撤回这份还没被回答的清单，这一段回到执行态',
      "deed review --due     只读：现在该谁审、清单在哪，机器读的一行 JSON（宿主插件用它决定起不起审查者）",
      "                 段审过了才谈期审：各段都关了之后，还有一份期审清单要判（deed review --all）；签收等它",
    ],
  },
  judge: {
    flags: ["said", "session"],
    usage: [
      'deed judge S01.1 --said "可以"     审查通过之后人判的那一下：人在对话里答了，把原话记下来（via:ask）',
      "                  面板上按的那一下仍然是另一个入口（via:panel）；这一条只是把「问过、答了」留在账上",
    ],
  },
  sign: {
    flags: ["words", "title", "session", "why", "shelve", "force", "said"],
    booleans: ["shelve", "force"],
    usage: [
      "deed sign     只说一句：签收在面板上按，或者在对话里答过之后用 --said 记那一句",
      'deed sign --said "人说的那句话"      人在对话里答过：把原话记下来（via:ask）',
      'deed sign --force --words "当事人那句话"      强制签收：明知还有没结清的也收掉，标记留在账本上，此后不再收活',
      'deed sign --shelve --why "为什么"      把这一期搁下：不签收，也不再往里加活，理由留在账本上',
    ],
  },
  state: { flags: [], usage: ["deed state"] },
  // 体检层：只读。它回答"这个工作区还是不是一个项目、差哪几条"，
  // 不产生行动，也不挡三种状态。
  debug: {
    flags: ["days", "json", "checks"],
    booleans: ["json", "checks"],
    usage: [
      "deed debug [--days 30] [--json] [--checks]   打印命令调用量：退出码、耗时、开关次数、窗口内没出现的动词与开关",
      "                  读的是 .deed/debug/*.jsonl（一次调用一行，不进账本、不进版本库）",
      "                  --checks 另印体检历史：哪一条红过几次、最近一次红是什么时候（.deed/tmp/checks.jsonl）",
    ],
  },
  map: {
    flags: ["write"],
    booleans: ["write"],
    usage: [
      "deed map                 这份代码由哪些文件组成：每个文件的首句注释，排成表（只读）",
      "deed map --write         写进 .deed/map.md；体检里的「每个文件都在这份地图上」读的就是它",
    ],
  },
  check: {
    flags: ["ledger", "gates", "all"],
    booleans: ["ledger", "gates", "all"],
    usage: [
      "deed check               体检：只跑能完全接管一件事的那几条（账本可读、忽略的路径没进版本库、同一条逻辑没有第二处）",
      "deed check --all         加上停用的那几条：它们只对 deed 自己成立，或要靠项目先声明自己的规矩",
      "deed check --ledger      账本能不能重放（逐行校验；坏了报哪一行哪一条，退出码 1）",
      "deed check --gates [名字…]   按账本里的 gates 顺序跑门，没过就退出码 1",
    ],
  },
  concepts: {
    flags: ["write"],
    booleans: ["write"],
    usage: ["deed concepts            一个概念落在哪些文件（写者 + 读到它的地方）", "deed concepts --write     把这份索引写进 docs/CONCEPTS.md"],
  },
  project: {
    flags: ["shape", "background", "layers", "parts", "extras", "check", "why"],
    repeat: ["check"],
    usage: [
      'deed project --shape software      声明这个工作区是一个项目（形态决定启用哪些约束）',
      'deed project --background "是什么、为谁、不做什么"',
      'deed project --layers "core=core:|spine,app=cli:core+lib|channel"   格=目录：可依赖的格|类（类可省）',
      'deed project --parts "core/events|spine,core/policy|entity"  一层的类可以细分（子路径优先）',
      'deed project --extras "scripts,examples"           不在结构里的顶层目录，说清它们不参与',
      'deed project --check "npm test" --check "npm run lint"    这个项目的合格标准：定了它，交付就必须带着它的结果',
    ],
  },
  serve: { flags: ["port"], usage: ["deed serve [--port 7317]"] },
  panel: {
    flags: ["stop", "restart"],
    booleans: ["stop", "restart"],
    usage: [
      "deed panel              看面板在不在（没在跑就拉起来，打印 URL）",
      "deed panel --restart    在原端口上换个新的：请旧的退场，地址不变",
      "deed panel --stop       让它退场（它自己收摊）",
    ],
  },
};

// 命令按三种状态分组：讨论把不确定说清，执行把说清的做出来，验收判它过没过。
// 管理面是与状态无关的手（装、看、声明、起面板）。帮助与 ORDER 都从这一处出。
export const GROUPS = [
  { title: "讨论 · 把讨论说清", verbs: ["say", "reply", "brief", "decide"] },
  { title: "执行 · 把说清的做出来", verbs: ["plan", "submit"] },
  { title: "验收 · 判它过没过", verbs: ["review", "judge", "sign"] },
  { title: "管理 · 装它、看它、声明它", verbs: ["init", "project", "concepts", "map", "state", "check", "debug", "serve", "panel"] },
];

export const ORDER = GROUPS.flatMap((one) => one.verbs);

export const HEAD = ["deed · 一个工作区的放行协议", "", "deed --version                   打印这个程序自己的版本"];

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
