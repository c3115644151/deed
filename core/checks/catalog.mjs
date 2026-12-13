// checks/catalog: 体检项的分层与治理入口。
// 检查不是一张成绩单：它先回答“这件事该在哪一层被处置”，再给出入口。
// - invariant：机制内不变式，失败了就挡写入；体检只把它指出来。
// - boundary：每个边界（open / sign / 检查）值得看一次的项目卫生；提醒，不挡。
// - governance：一个项目级动作，走正常会话；体检只负责发现问题，不负责修。
// - self：只对 deed 自己成立，属于维护者的自检，不进入用户项目体检。
export const LAYERS = {
  workspace: { layer: "invariant", entry: "deed check --ledger" },
  ignored: { layer: "boundary", entry: "deed check --govern " },
  areas: { layer: "boundary", entry: "deed project --area" },
  shape: { layer: "governance", entry: "deed check --govern " },
  background: { layer: "governance", entry: "deed check --govern " },
  "file-size": { layer: "governance", entry: "deed check --govern " },
  duplicates: { layer: "governance", entry: "deed check --govern " },
  trash: { layer: "governance", entry: "deed check --govern " },
  registry: { layer: "self", entry: "deed check --self" },
  "free-names": { layer: "self", entry: "deed check --self" },
  "state-owners": { layer: "self", entry: "deed check --self" },
  "system-layers": { layer: "self", entry: "deed check --self" },
  tree: { layer: "self", entry: "deed check --self" },
};

export const GROUPS = [
  { id: "invariant", title: "阻塞" },
  { id: "boundary", title: "债务" },
  { id: "governance", title: "治理" },
  { id: "self", title: "自检" },
];

export const GOVERNANCE = [
  {
    id: "restructure",
    title: "把项目区收成 deed 的建议结构",
    checks: ["shape", "background", "areas"],
    goal: "项目区有一个能被 deed 读懂的结构",
    steps: [
      "先看 deed project 的声明与盘上的目录差在哪：缺的格补目录，多出来的目录认领或写进 extras",
      '把背景写成一句：deed project --background "这个项目是什么、为谁、不做什么"',
      "再运行一次 deed check --all 确认声明与盘对上",
    ],
  },
  {
    id: "split",
    title: "拆开超过上限的文件",
    checks: ["file-size"],
    goal: "文件按它真正回答的问题分家",
    steps: [
      "先看 check 点名的文件、行数与分支数",
      "按职责拆文件，不按行数机械切",
      "拆完跑测试；剩下的登记进 why-long 并写清什么时候消",
    ],
  },
  {
    id: "merge",
    title: "合并同形的两份逻辑",
    checks: ["duplicates"],
    goal: "一个答案只有一个定义",
    steps: [
      "把 check 点名的两份函数放在一起读，确认它们是同一个问题",
      "合成一处，放到 facts/ 或 policy/",
      "调用方改 import，跑测试",
    ],
  },
  {
    id: "clean",
    title: "清掉项目里的临时件",
    checks: ["trash", "ignored"],
    goal: "删掉的成本可预期",
    steps: [
      "把临时件集中到 .tmp/<种类>/，不在仓库里另建临时目录",
      "被忽略却仍在版本库里的路径，用 git rm -r --cached <路径> 从索引里拿掉",
      "要留下的产物提交进版本库，不要靠忽略规则",
    ],
  },
  {
    id: "describe",
    title: "给项目写一句背景",
    checks: ["background"],
    goal: "项目有一个可判的背景句",
    steps: ['deed project --background "这个项目是什么、为谁、不做什么"'],
  },
];

const byId = new Map(GOVERNANCE.map((one) => [one.id, one]));

export const governById = (id) => byId.get(String(id)) ?? null;

export function checkView(row) {
  const meta = LAYERS[row.id] ?? { layer: "self", entry: "deed check --self" };
  return { ...row, ...meta };
}

export function diagnose(rows) {
  const augmented = rows.map(checkView);
  return GROUPS.map((group) => ({
    ...group,
    checks: augmented.filter((one) => one.layer === group.id && one.verdict === "fail"),
  }));
}

export function governFor(rows) {
  const failed = new Set(rows.filter((one) => one.verdict === "fail").map((one) => one.id));
  return GOVERNANCE.filter((one) => one.checks.some((id) => failed.has(id)));
}
