// scripts/affected.mjs: 改完先跑这一句。
// 它用秒级的代价回答两件事：写坏了的测试文件（node --check 全部 test），
// 以及这一次改动真正会碰到的那些用例（按 import 反推，不靠人记名单）。
//
// 为什么要有它：test:fast 原来是一张手写的名单，cli 的用例不在上面——三次把正则改坏
// 都发生在 test/cli-review1，那份名单一次也没拦住，于是每次都退回全量（6-8 分钟一次）。
//
// 三档：
//   node scripts/affected.mjs              只报要跑哪些文件（不跑）
//   node scripts/affected.mjs --run        先查语法，再跑那些文件
//   node scripts/affected.mjs --all --run  语法 + 全量（发清单或推送前那一档）
import fs from "node:fs";
import path from "node:path";
import { launchSync } from "../../lib/proc.mjs";
import { treeOf } from "../../lib/tree.mjs";
import { sweepWorkspaces } from "../../scripts/test-clean.mjs";

const root = process.cwd();
const flags = new Set(process.argv.slice(2).filter((one) => one.startsWith("--")));
const runNode = (args) => launchSync("node", args, { cwd: root, stdio: "inherit", timeout: 900000 });

// 原样保留每一行：git status --porcelain 的前两格是状态（" M" 里第一格是空格），
// 先 trim 再切会把路径切掉两个字符（这一版就是这么把 core/fold.mjs 读丢的）。
const git = (args) => {
  const out = launchSync("git", args, { cwd: root, encoding: "utf8", timeout: 20000 });
  if (out.status !== 0) return [];
  return out.stdout.split("\n").map((one) => one.replace(/\r$/u, "")).filter(Boolean);
};

// 这个门上次跑到哪一次提交：跑过就记下来。拉下来一串提交时，从那次到现在全算改动——
// HEAD~1..HEAD 只看得见最后一条，那正是「刚 pull 完却说没有受影响的用例」的来源。
const GATE = path.join(root, ".deed", "tmp", "fast-gate.json");
const headNow = () => git(["rev-parse", "HEAD"])[0] ?? null;
const gateBase = () => {
  try {
    return JSON.parse(fs.readFileSync(GATE, "utf8")).head ?? null;
  } catch {
    return null;
  }
};
const markGate = () => {
  const head = headNow();
  if (!head) return;
  try {
    fs.mkdirSync(path.dirname(GATE), { recursive: true });
    fs.writeFileSync(GATE, JSON.stringify({ head, at: new Date().toISOString() }) + "\n", "utf8");
  } catch {
    // 记号写不进去只是下次慢一点，不影响这一次。
  }
};

// 改动了哪些文件：工作区里动过的、还不存在的、以及「上次这个门之后」的提交里的。
const changed = () => {
  const rows = new Set();
  for (const line of git(["status", "--porcelain"])) {
    // 两位状态 + 一个空格，之后才是路径。
    const name = line.replace(/^..\s/u, "").trim().replace(/^"|"$/gu, "");
    if (!name || name.startsWith(".deed/") || name.startsWith(".tmp/")) continue;
    rows.add(name.split(" -> ").pop());
  }
  const base = gateBase();
  const head = headNow();
  const span = base && head && base !== head ? [base, head] : ["HEAD~1", "HEAD"];
  for (const name of git(["diff", "--name-only", ...span])) {
    if (name.startsWith(".deed/") || name.startsWith(".tmp/")) continue;
    rows.add(name);
  }
  // 工作树干净、又刚好没有提交时，这里没有别的可说——给一句，别让人以为这门查过了。
  if (!base && rows.size <= 1) console.log("基准 · 还没有跑过这个门的记录：只覆盖最后一次提交（HEAD~1..HEAD）");
  return [...rows].filter((one) => one && fs.existsSync(path.join(root, one)));
};

const TEST = /^test\/.+\.test\.mjs$/u;

const pick = (files) => {
  const tree = treeOf(root);
  const all = (tree.files ?? []).filter((one) => TEST.test(one));
  const back = new Map();
  for (const edge of tree.imports ?? []) {
    if (!back.has(edge.to)) back.set(edge.to, []);
    back.get(edge.to).push(edge.from);
  }
  // 从改动出发往上走：谁 import 了它，谁 import 了那些谁……
  const seen = new Set();
  const queue = files.slice();
  while (queue.length > 0) {
    const one = queue.pop();
    for (const up of back.get(one) ?? []) {
      if (seen.has(up)) continue;
      seen.add(up);
      queue.push(up);
    }
  }
  const hits = all.filter((one) => files.includes(one) || seen.has(one));
  if (flags.has("--debug")) console.log("debug · imports " + (tree.imports ?? []).length + " · seen " + seen.size + " · files " + JSON.stringify(files));
  // 碰到太宽的就退回全量：反推拿不准的时候，宁可慢一次，不要漏一次。
  const wide = hits.length >= Math.max(8, Math.ceil(all.length * 0.6));
  return { all, hits: wide ? all : hits, wide, narrow: hits };
};

const lint = () => {
  // 每个测试文件能不能编译：语法错长什么样，这一句一秒钟就说清，不必等测试跑完。
  const dir = path.join(root, "test");
  const files = [];
  const walk = (at) => {
    for (const one of fs.readdirSync(at, { withFileTypes: true })) {
      const full = path.join(at, one.name);
      if (one.isDirectory()) walk(full);
      else if (one.name.endsWith(".mjs")) files.push(full);
    }
  };
  if (!fs.existsSync(dir)) return { files: 0, bad: 0 };
  walk(dir);
  let bad = 0;
  for (const file of files) {
    const out = launchSync("node", ["--check", file], { encoding: "utf8", timeout: 20000 });
    if (out.status !== 0) {
      bad += 1;
      console.log("✗ " + path.relative(root, file).replace(/\\/gu, "/"));
      console.log(String(out.stderr ?? "").split("\n").slice(0, 4).join("\n"));
    }
  }
  console.log(bad === 0 ? "语法 · " + files.length + " 个测试文件都读得动" : "语法 · " + bad + " 个读不动");
  return { files: files.length, bad };
};

const main = () => {
  // 跑之前先收掉十分钟前留下的那些工作区：它们留在系统临时目录里，
  // 别的进程（包括 next 的 state）会把它们当成工作区去扫。
  sweepWorkspaces();
  const syntax = lint();
  if (syntax.bad > 0) {
    console.log("先把读不动的那些改好：语法错不该用一次全量去发现。");
    process.exit(1);
  }
  const files = changed();
  const picked = pick(files);
  console.log("改动 · " + (files.length === 0 ? "（没有）" : files.length + " 个文件"));
  if (flags.has("--all")) {
    if (!flags.has("--run")) return console.log("要跑全量就加 --run");
    console.log("全量 · node --test --test-concurrency=2");
    const ok = runNode(["--test", "--test-concurrency=2"]).status ?? 1;
    if (ok === 0) markGate();
    process.exit(ok);
  }
  const list = picked.wide ? picked.all : picked.narrow;
  const why = picked.wide && picked.narrow.length > 0 ? "（改动面太宽，按全量算）" : "";
  if (list.length === 0) {
    console.log("没有受影响的用例：这一次只动了没人 import 的东西。");
    return;
  }
  if (!flags.has("--run")) {
    console.log("要跑 · " + list.length + " / " + picked.all.length + " 个测试文件" + why);
    for (const one of list) console.log("  " + one);
    return;
  }
  console.log("跑 · " + list.length + " / " + picked.all.length + " 个测试文件" + why);
  const ok = runNode(["--test", "--test-concurrency=2", ...list]).status ?? 1;
  // 只在这一档真跑过之后记基准：没跑过就说「覆盖到哪」，等于给人一个假的安心。
  if (ok === 0) markGate();
  process.exit(ok);
};

// node --test 会把 test/ 下的每个 .mjs 都当测试文件加载：被它加载时什么也不做，
// 否则这一跑就成了「测试跑测试」的递归。直接执行时不带 NODE_TEST_CONTEXT。
if (process.env.NODE_TEST_CONTEXT === undefined) main();
