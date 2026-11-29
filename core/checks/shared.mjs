// core/checks/shared.mjs：体检层共用的事实表与阈值。
//
// 它们原来是 core/checks.mjs 的一段：一条检查一张表，共用的是「层怎么认」「上限是多少」。
// 现在检查一条一个文件，共用的部分只剩这里——改阈值改一处，十一条一起跟。

// 范式的"格"：一类项目至少要有的角色。目录名可以不同——用 role 说清它是哪一格，
// 但格本身不能缺：缺一格，结构里就一定少了一类东西。
export const PARADIGM = {
  software: ["core", "app", "tests"],
  document: ["texts", "tests"],
  data: ["data", "schema", "tests"],
  work: ["tests"],
  free: [],
};


// ---- 系统结构那三条（docs/DESIGN.md 13.6）----------------------------------
// 这三条不判"这个工作区的项目像不像个项目"，判的是**deed 自己这套源码**的结构：
// 一次改动要读多少、一条事件的处理散没散、依赖有没有反着走。它们读盘上的事实（tree），
// 不自己读文件——体检层是纯的。

// 路径 → 层。两个目录以下的都算它所在的那一层（replay/reducers/work.mjs 算 replay）。
export const layerOf = (file) => {
  const parts = String(file).split("/");
  if (parts[0] === "adapters") return "adapters";
  return parts.length > 1 ? parts[0] : ""; // core / lib / cli / board / adapters
};

// 只允许这些方向：谁可以 import 谁。反着的每一条都报出来，附文件与它引了谁。
export const MAY_IMPORT = {
  core: ["core"],
  lib: ["lib", "core"],
  cli: ["cli", "lib", "core", "board"],
  board: ["board", "lib", "core"],
  adapters: ["adapters", "lib", "core"],
};

// 单文件上限：分支数硬、行数软。数值与 docs/PLAN-ARCH.md §4 的表是同一份。
// 纯字面量（样式、页面脚本、表格）不带判断：它只受行数约束，不受分支数约束。
export const DATA = [
  // 体检层自己是一张登记表（每条检查一行），不是决策链。
  /^core\/checks\.mjs$/,/^board\/page\.mjs$/u, /^core\/[a-z]+\/data\//u];

// 豁免：分支多，但确实只答一个问题。每一条都要写明理由与什么时候该消掉——
// 它是"登记过的不合规矩"，不是"不用管"。体检里会把这些列出来，删掉豁免就恢复红。
export const WHY_LONG = {
  "cli/verbs/submit.mjs": { why: "一条命令的流程本身：--run/期望/字节/记账各自的拒绝句都在这一个出口上", until: "P5 结束前再评估" },
  "cli/submit/echo.mjs": { why: "一条事件一句话，11 条消息不是 11 个判断", until: "P5 结束前再评估" },
  "cli/verbs/review.mjs": { why: "结论外壳：--due/--skip/出清单/落结论四条路的拒绝句都在这个出口上", until: "P5 结束前再评估" },
  "core/stale.mjs": { why: "一条标准过没过：先在任务里筛候选、再按命令面比开关，两个筛子串在一条判断里", until: "等有人真的按它改过两次标准" },
};

// 类 → 上限：项目声明了 class 时按类判，没声明就按路径默认（下面那张表）。
// 这是「通用」与「本仓特例」的分界：声明把规则从路径名里救出来。
export const CLASS_LIMITS = {
  spine: { branches: 16, lines: 400 },
  entity: { branches: 8, lines: 300 },
  channel: { branches: 10, lines: 250 },
  support: { branches: 10, lines: 300 },
};

export const classOf = (tree, file) => {
  // 子路径优先（最长匹配）：同一层里可以既有脊柱也有实体。
  const parts = [...(tree.project?.parts ?? [])].sort((a, b) => b.dir.length - a.dir.length);
  for (const part of parts) {
    if (file === part.dir || file.startsWith(part.dir + "/")) return part.class;
  }
  const layers = tree.project?.layers ?? [];
  for (const layer of layers) {
    if (!layer.class) continue;
    const dir = layer.dir.replace(/\/+$/u, "");
    if (file === dir || file.startsWith(dir + "/")) return layer.class;
  }
  return null;
};

export const LIMITS = [
  // 今天的热点：拆完就该落回上限内。把它们写在这里，红的就是"要拆的地方"，不是"新写的代码"。
  { match: /^core\/fold\.mjs$/u, lines: 80, branches: 6, what: "core/fold.mjs（目标：分发器）" },
  { match: /^core\/events\.mjs$/u, lines: 220, branches: 12, what: "core/events.mjs（目标：拆成 events/<域>）" },
  { match: /^cli\/session\.mjs$/u, lines: 150, branches: 8, what: "cli/session.mjs（目标：只剩 io 帮助）" },

  { match: /^core\/events\//u, lines: 220, branches: 12, what: "events/*" },
  { match: /^core\/replay\/reducers\//u, lines: 260, branches: 16, what: "replay/reducers/*" },
  { match: /^core\/policy\//u, lines: 150, branches: 8, what: "policy/*" },
  { match: /^core\/facts\//u, lines: 200, branches: 8, what: "facts/*" },
  { match: /^cli\/verbs\//u, lines: 200, branches: 10, what: "cli/verbs/*" },
  { match: /^cli\/(submit|review)\//u, lines: 200, branches: 10, what: "cli/submit|review/*（纯函数那半边）" },
  { match: /^cli\/session\//u, lines: 200, branches: 16, what: "cli/session/*（记账、认开关、说话、印状态）" },
  { match: /^board\/render\//u, lines: 200, branches: 12, what: "board/render/*" },
];

// 通道（cli/board/adapters）不是写者：它们只翻译，真写状态的仍是它调用的那个模块。
export const startsWithChannel = (file) => /^(?:cli|board|adapters)\//u.test(file);
