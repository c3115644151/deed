
// ---- 同形函数体：拆开之后，同一条逻辑被抄到第二处，靠它对账 ----
// 归一化：去注释、字符串一律折成 "s"、标识符折成 i、只保留关键字——
// 这样改了名字照抄的两份会撞在一起；短于 24 个 token 的不算（本来就长得像）。
const KEYWORDS = new Set([
  "if", "else", "return", "const", "let", "var", "for", "of", "in", "new", "typeof", "await",
  "async", "function", "true", "false", "null", "undefined", "throw", "try", "catch", "switch",
  "case", "break", "default", "while", "do", "delete", "instanceof", "void", "class", "extends", "this",
]);

function canonBody(body) {
  return body
    .replace(/\/\*[\s\S]*?\*\//gu, " ")
    .replace(/\/\/[^\n]*/gu, " ")
    .replace(/"(?:\\.|[^"\\])*"/gu, "\"s\"")
    .replace(/'(?:\\.|[^'\\])*'/gu, "'s'")
    .replace(/`(?:\\.|[^`\\])*`/gu, "`s`")
    .replace(/[A-Za-z_$][\w$]*/gu, (word) => (KEYWORDS.has(word) ? word : "i"))
    // 标点前后加空格，tokens 才数得准（否则 i.i.i( 会算成一个）。
    .replace(/([(){}[\],;:=<>+\-*/!&|?])/gu, " $1 ")
    .replace(/\s+/gu, " ")
    .trim();
}

// 每个具名函数（箭头带块 或 function 声明）取体，按归一化后的形状归类。
export function bodyShapes(text) {
  const out = [];
  const re = /(?:const|let)\s+(\w+)\s*=\s*(?:async\s*)?\(([^)]*)\)\s*=>\s*\{|function\s+(\w+)\s*\(([^)]*)\)\s*\{/gu;
  for (const hit of text.matchAll(re)) {
    const name = hit[1] ?? hit[3];
    let depth = 0;
    let at = hit.index + hit[0].length - 1;
    for (; at < text.length; at += 1) {
      if (text[at] === "{") depth += 1;
      else if (text[at] === "}") {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    const shape = canonBody(text.slice(hit.index + hit[0].length - 1, at + 1));
    if (shape.split(" ").length >= 24) out.push({ name, shape });
  }
  return out;
}
// tree: 盘上的事实，交给检查层"看"，而不是让检查层自己去读盘。
// 检查层因此是纯的：同样的账本 + 同样的目录快照，永远得到同样的结论。
import fs from "node:fs";
import { launchSync } from "./proc.mjs";
import path from "node:path";

// 这些目录里的东西不是"项目结构"的一部分：账本、过程材料、依赖、版本库。
// .stryker-tmp / coverage / .nyc_output：跑工具留下的副本目录。把它们算进「同一条逻辑没有第二处」
// 「每个文件都在这份地图上」，只是噪音——那些是别的文件的拷贝。
const SKIP = new Set([
  "node_modules", ".git", ".deed", ".deed-test", ".tmp", ".shots", ".work", ".archify", ".idea", ".vscode",
  "dist", "build", ".stryker-tmp", "coverage", ".nyc_output", ".turbo", ".cache",
]);

const IMPORT = /(?:from|import)\s*\(?\s*["']([^"']+)["']/gu;
// 一个相对 import 具体要了哪些名字：移函数时漏掉的那个名字，靠它对账。
// import { a, b as c } from "./x.mjs" 与 import x from "./x.mjs" 都认。
// 也算上转出口：export { a } from "./x.mjs" 里的 a 同样是"要 x.mjs 有 a"。
const NAMED = /(?:import|export)\s*(?:\{[^}]*\}|\w+)\s*from\s*["']([^"']+)["']/gu;
const NAMES = /\{([^}]*)\}/u;
const EXPORTS = /^export\s+(?:const|function|class|async function|let)\s+(\w+)|^export\s*\{([^}]*)\}/gmu;

function walk(root, at, out, pruned = new Set()) {
  let entries = [];
  try {
    entries = fs.readdirSync(at, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (SKIP.has(entry.name)) continue;
    const full = path.join(at, entry.name);
    const shown = path.relative(root, full).replace(/\\/gu, "/");
    // 被忽略的目录整棵跳过：里面的文件既不是「项目结构」，也不该被读第二遍。
    if (pruned.has(shown)) continue;
    if (entry.isDirectory()) walk(root, full, out, pruned);
    else if (entry.isFile()) out.push(shown);
  }
}

// git 说「这个目录整棵不在版本库里」的那一层：只取顶层两段（enough 精度的剪枝，不做逐文件判定）。
// 一条 `ls-files -oi --directory` 就够，读不动 git 时返回空集——今天是走全量，跟从前一样。
const prunedCache = new Map();
function prunedDirs(root) {
  const key = path.resolve(root);
  if (prunedCache.has(key)) return prunedCache.get(key);
  let out = new Set();
  try {
    const one = launchSync("git", ["ls-files", "-oi", "--exclude-standard", "--directory", "-z"], { cwd: root, encoding: "utf8", timeout: 5000 });
    if (one.status === 0 && one.stdout) out = new Set(one.stdout.split("\0").filter(Boolean).map((p) => p.replace(/\/$/u, "").replace(/\\/gu, "/")));
  } catch {
    out = new Set();
  }
  prunedCache.set(key, out);
  return out;
}

// 一个文件给哪些字段赋过值：`x.field = …`（不含 == 比较与属性读取）。
// 谁写一片状态，是「概念」的标准；字段名本身不区分实体（session.closedAt 与 segment.closedAt），
// 所以这里只抽事实，实体归属由声明（core/replay/owners.mjs）说。
// `this.field = …` 不算：那是对象自己的属性（Error 的 name 就是这样），不是账本的哪片状态。
const ASSIGN = /([A-Za-z_$][\w$]*)\.([A-Za-z_$][\w$]*)\s*=(?!=)/gu;

// 注释与字符串里的 `x.field = …` 不是写入：整篇都是字面量的模块也一样。
const stripProse = (text) =>
  text
    .replace(/\/\*[\s\S]*?\*\//gu, " ")
    .replace(/\/\/[^\n]*/gu, " ")
    .replace(/`(?:\\[\s\S]|[^\\`])*`/gu, '""')
    .replace(/"(?:\\[\s\S]|[^\\"])*"/gu, '""')
    .replace(/'(?:\\[\s\S]|[^\\'])*'/gu, '""');

function writesOf(root, files) {
  const out = {};
  for (const rel of files) {
    if (!rel.endsWith(".mjs")) continue;
    let text = "";
    try {
      text = fs.readFileSync(path.join(root, rel), "utf8");
    } catch {
      continue;
    }
    const fields = [...new Set(
      [...stripProse(text).matchAll(ASSIGN)].filter((one) => one[1] !== "this").map((one) => one[2]),
    )];
    if (fields.length) out[rel] = fields;
  }
  return out;
}

// 一个文件"在管几件事"的近似：决策分支的个数。行数会被注释和长表达式污染，
// 分支数不会——它是 R1 的硬指标（口径见 docs/DESIGN.md 13.6）。
const BRANCH = /\b(?:if|else\s+if)\s*\(|\bcase\s+["'`]|\?\s*[^?:\n]{1,40}:/gu;

// 只解析相对 import：外部包不在"这个项目的分层"里，它们的依赖方向不归这条检查管。
export function treeOf(root) {
  const files = [];
  // 先问 git「哪些目录整棵不属于这份代码」：测试工作区、临时件、依赖缓存。
  // 从前靠一张写死的名单，漏一个就是一次七十兆字节的走盘——一次 state 能从 0.7 秒掉到 2.7 秒；
  // 名单也不该追着每个新工具跑。忽略清单是仓库自己的说法，这里只是照读；不在仓库里就没有这份单子。
  // 一路剪枝 + 一路不剪、只为了知道「剪掉了哪些目录」：
  // 两份都能在有问题的树上得到正确的结论；诚实代价是多走一遍目录（不算读文件）。
  // 一份剪过的名单配一份全量名单，读代码的人分不清哪个是「项目结构」、哪个是「这次跳过的东西」。
  // 能不能省掉这一遍：只有既没有忽略清单、又要答「不在项目里的目录有没有被 git 跟踪」时才需要它，
  // 而这正是要判的事本身——所以老老实实走两遍，把两种事实都拿全。
  const pruned = prunedDirs(root);
  walk(root, root, files, pruned);
  // 顶层目录也是事实：空的临时目录一样是"仓库里另起了一个根"，靠文件列表看不见它。
  // 「剪枝剪掉了什么」也要是一份真事实：给检查层一个和从前同形的 directories 字段，
  // 再把剪掉的顶层目录与不剪时的文件数一并交出去——检查该怎么判，交给检查层。
  const topDirs = (() => {
    try {
      return fs.readdirSync(root, { withFileTypes: true }).filter((one) => one.isDirectory()).map((one) => one.name).sort();
    } catch {
      return [];
    }
  })();
  const prunedTop = [...new Set([...pruned].map((one) => one.split("/")[0]))].filter((one) => topDirs.includes(one)).sort();
  files.sort();
  // 哪些顶层目录里有被 git 跟踪的文件：一个顶层目录要么是项目的一部分（有东西被跟踪），
  // 要么是别人（或我自己）随手建出来的临时根。这条规矩不需要维护名单，也不认名字。
  // 拿不到 git（不是仓库、没装 git）时留 null：调用方退回老办法，而不是判成"全都不跟踪"。
  const trackedTops = (() => {
    try {
      const out = launchSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8", timeout: 5000 });
      if (out.status !== 0 || !out.stdout) return null;
      return [...new Set(out.stdout.split("\0").filter(Boolean).map((one) => one.split("/")[0]))].sort();
    } catch {
      return null;
    }
  })();
  // 「声明不进版本库」与「真的不在版本库里」是同一件事的两面：.gitignore 说了不算，
  // 得看 git 还在不在跟踪它。先加了 .gitignore、忘了 git rm --cached，就是这样漂的
  // （本仓的 .deed/debug 一直是这种状态：注释说它不进版本库，它却在里面）。
  const ignoredTracked = (() => {
    try {
      const out = launchSync("git", ["ls-files", "-ci", "--exclude-standard", "-z"], { cwd: root, encoding: "utf8", timeout: 5000 });
      if (out.status !== 0) return null;
      return out.stdout.split("\0").filter(Boolean).sort();
    } catch {
      return null;
    }
  })();
  const imports = [];
  for (const file of files) {
    if (!/\.(?:mjs|js|cjs|ts|tsx)$/u.test(file)) continue;
    let text = "";
    try {
      text = fs.readFileSync(path.join(root, file), "utf8");
    } catch {
      continue;
    }
    for (const hit of text.matchAll(IMPORT)) {
      const spec = hit[1];
      if (!spec.startsWith(".")) continue;
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(file), spec));
      imports.push({ from: file, to: target.replace(/^\.\//u, "") });
    }
  }
  // 每个源文件的行数与分支数：检查层拿它判上限，不自己读盘。
  const stats = [];
  for (const file of files) {
    if (!/\.(?:mjs|js|cjs|ts|tsx)$/u.test(file)) continue;
    let text = "";
    try {
      text = fs.readFileSync(path.join(root, file), "utf8");
    } catch {
      continue;
    }
    stats.push({ file, lines: text.split("\n").length, branches: (text.match(BRANCH) ?? []).length });
  }
  // 地图：docs/STRUCTURE.md 里被反引号括起来的路径，是「这份代码由哪些文件组成」的唯一名单。
  // 地图：deed map --write 生成的 .deed/map.md 优先（任何项目都能有一份）；
  // 没有它才回落到 docs/STRUCTURE.md（deed 自己那份手写的表）。两边都是「反引号里的路径」。
  let map = null;
  for (const candidate of [path.join(".deed", "map.md"), path.join("docs", "STRUCTURE.md")]) {
    try {
      const text = fs.readFileSync(path.join(root, candidate), "utf8");
      map = [...text.matchAll(/`([^`\s]+\.(?:mjs|cjs|js|jsx|ts|tsx|java|kt|py|go|rs|lua))`/gu)].map((hit) => hit[1]);
      break;
    } catch {
      map = null;
    }
  }
  // 这个工作区是不是 deed 自己：系统结构那三条只对它成立，对用户项目不成立。
  let self = false;
  try {
    self = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).name === "deed";
  } catch {
    self = false;
  }
  const readOne = (file) => {
    try {
      return fs.readFileSync(path.join(root, file), "utf8");
    } catch {
      return "";
    }
  };
  const eventKinds = [];
  for (const file of files) {
    if (!file.startsWith("core/events/")) continue;
    if (file.endsWith("/index.mjs") || file.endsWith("/shape.mjs")) continue;
    const hit = /export const KINDS = (\[[^\]]*\])/u.exec(readOne(file));
    if (hit) eventKinds.push(...JSON.parse(hit[1]));
  }
  // 过渡期里 fold 还可能留着分支；移完之后这里永远是空的。
  const foldCases = [...readOne("core/fold.mjs").matchAll(/case "([\w.]+)"|\n/gmu)].filter((hit) => hit[1]).map((hit) => hit[1]);
  // 处理处：注册表里的 kind。
  const reducerKinds = [];
  for (const file of files) {
    if (!file.startsWith("core/replay/reducers/")) continue;
    for (const hit of readOne(file).matchAll(/^ {2}"([\w.]+)":/gmu)) reducerKinds.push(hit[1]);
  }
  // 清单是系统每次 submit 都读的那份文件：它在不在、有没有内容，是盘上的事实。
  // 清单住在档案里（sessions/<档>/execute/tasks.md）：任一份非空，就说明这个工作区真在用清单。
  let plan = false;
  try {
    const base = path.join(root, ".deed", "sessions");
    for (const name of fs.readdirSync(base)) {
      const file = path.join(base, name, "execute", "tasks.md");
      if (fs.readFileSync(file, "utf8").trim().length > 0) {
        plan = true;
        break;
      }
    }
  } catch {
    plan = false;
  }
  // 每个文件导出的名字，与每条相对 import 要的名字。
  const exportsOf = new Map();
  const wants = [];
  for (const file of files) {
    if (!/\.(?:mjs|js)$/u.test(file)) continue;
    const text = readOne(file);
    const names = [];
    for (const hit of text.matchAll(EXPORTS)) {
      if (hit[1]) names.push(hit[1]);
      if (hit[2]) names.push(...hit[2].split(",").map((x) => x.trim().split(/\s+as\s+/u)[0]).filter(Boolean));
    }
    exportsOf.set(file, names);
    for (const hit of text.matchAll(NAMED)) {
      const spec = hit[1];
      if (!spec.startsWith(".")) continue;
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(file), spec)).replace(/^\.\//u, "");
      const inside = NAMES.exec(hit[0]);
      const asked = inside ? inside[1].split(",").map((x) => x.trim().split(/\s+as\s+/u)[0]).filter(Boolean) : [];
      wants.push({ from: file, to: target, names: asked });
    }
  }
  // 「用了却没带过来」：移函数最常留的坑。只认在仓库别处被导出的名字，
  // 这样误报几乎为零；本地变量撞名很罕见，撞了也值得看直接。
  // exportsOf 是 Map：要 .values()，不是 Object.values（那样恒为空集，扫描会永远静悄悄）。
const allExports = new Set([...exportsOf.values()].flat());
  const freeNames = {};
  for (const file of files) {
    if (!/\.(?:mjs|js)$/u.test(file)) continue;
    // 注释里的词不是代码：先剥掉，再扫。
    const text = readOne(file).replace(/\/\*[\s\S]*?\*\//gu, "").replace(/(^|[^:])\/\/.*$/gmu, "$1");
    const declared = new Set(exportsOf.get(file) ?? []);
    for (const hit of text.matchAll(/export\s+default\s+(?:async\s+)?function\s+(\w+)/gu)) declared.add(hit[1]);
    for (const hit of text.matchAll(/^(?:\s*)(?:const|let|var|function|class)\s+(\w+)/gmu)) declared.add(hit[1]);
    // import 语句可能跨行、可能一次要十几个名字：整段扫一遍，段里出现的名字都算带过来了。
    for (const stmt of text.matchAll(/import\s[\s\S]*?from\s*["'][^"']+["']/gu)) {
      for (const word of stmt[0].matchAll(/([A-Za-z_$][\w$]*)/gu)) declared.add(word[1]);
    }
    for (const hit of text.matchAll(/(?:import|export)\s*(?:\{(?:[^}]*)\}|(\w+))\s*from/gmu)) {
      const inside = /\{([^}]*)\}/u.exec(hit[0]);
      if (inside) for (const one of inside[1].split(",")) {
        const name = one.trim().split(/\s+as\s+/u).pop().trim();
        if (name) declared.add(name);
      }
      if (hit[1]) declared.add(hit[1]);
    }
    for (const hit of text.matchAll(/(?:const|let|var)\s*\{([^}]*)\}/gu)) for (const one of hit[1].split(",")) {
      const name = one.trim().split(/[:=]/u).pop().trim();
      if (name) declared.add(name);
    }
    for (const hit of text.matchAll(/(?:function\s+\w*\s*\(([^)]*)\)|=>\s*\(?\s*([\w,\s]+)\)?\s*=>|\(([^)]*)\)\s*=>)/gu)) {
      for (const group of [hit[1], hit[2], hit[3]]) if (group) for (const one of group.split(",")) {
        // 参数可能被包在括号里、也可能解构：`((resolve) =>` 与 `({ id }) =>` 的开头都不是标识符。
        // 先剥掉开头的括号与空白，再取第一个标识符——不剥的话 resolve 会被当成漏掉的 import。
        const name = one.trim().replace(/^[^A-Za-z_$]+/u, "").split(/[=:\s]/u)[0];
        if (name && /^[A-Za-z_$][\w$]*$/u.test(name)) declared.add(name);
      }
    }
    // 只看「被当成函数调用」的名字：字符串里的词、对象键、属性访问都不算。
    const callable = new RegExp("(?<![.\\w$/])([A-Za-z_$][\\w$]*)\\s*\\(", "gu");
    const used = new Set([...text.matchAll(callable)].map((hit) => hit[1]));
    const left = [...used].filter((name) => allExports.has(name) && !declared.has(name));
    if (left.length) freeNames[file] = left;
  }
  // 跨文件的同形体：同一段逻辑抄到第二处时，这里会撞出来。同一个文件里的重复不算（那是这个文件自己的事）。
  const shapes = [];
  for (const file of files) {
    if (!/\.(?:mjs|js)$/u.test(file)) continue;
    for (const one of bodyShapes(readOne(file))) shapes.push({ file, name: one.name, shape: one.shape });
  }
  const byShape = new Map();
  for (const one of shapes) {
    if (!byShape.has(one.shape)) byShape.set(one.shape, []);
    byShape.get(one.shape).push(one);
  }
  const duplicates = [...byShape.values()]
    .filter((group) => new Set(group.map((one) => one.file)).size > 1)
    .map((group) => group.map((one) => one.file + ":" + one.name));

  const writes = writesOf(root, files);
  return { files, imports, topDirs, trackedTops, ignoredTracked, writes, duplicates, wants, freeNames, exports: Object.fromEntries(exportsOf), plan, stats, eventKinds, foldCases, reducerKinds, self, map };
}

// 相对引用的环：不走一遍看不见，但它决定谁先被加载、谁拿到 undefined。
// 深度优先，栈里再碰到自己就记一条（从环上的点起，绕回它为止）。
export const cyclesOf = (tree) => {
  const edges = new Map();
  for (const one of tree.imports ?? []) {
    if (!edges.has(one.from)) edges.set(one.from, []);
    edges.get(one.from).push(one.to);
  }
  const seen = new Map();
  const stack = [];
  const cycles = [];
  const walk = (node) => {
    seen.set(node, 1);
    stack.push(node);
    for (const next of edges.get(node) ?? []) {
      const state = seen.get(next) ?? 0;
      if (state === 1) cycles.push(stack.slice(stack.indexOf(next)).concat(next).join(" → "));
      else if (state === 0) walk(next);
    }
    stack.pop();
    seen.set(node, 2);
  };
  for (const node of edges.keys()) if (!(seen.get(node) ?? 0)) walk(node);
  return cycles;
};
