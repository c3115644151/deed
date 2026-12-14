// 前后端对齐：模型给了什么，页面到底读了什么。
//
// 这条守卫盯的是「后端算出来、前端从来没读」这一类静默丢失：模型里加了一格，页面不显示，
// 没人会报错——人只是永远看不到那条事实。反过来，页面要的东西模型没给，页面上就是一片「—」，
// 也没人会报错。所以这里把两件事钉成一张表：
//
// 1. REQUIRED：这几格必须被 app.js 读到（它们是「人在这一页上做判断」的依据）；
// 2. ALLOWED：确实还没上页的那几格，逐个写清为什么——新加一格而不读，这条就红。
//
// 文本匹配是粗的（同名键在别的对象上也出现过），它挡不住「读了 A 的 goal 却以为读了 B 的」，
// 但挡得住「加了却没人读」。细的那一层靠易读的字段名与评审，不靠这一条。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { modelOf } from "../board/pulse/model.mjs";
import { workspace } from "./support/lib.mjs";
import { addTask, boot, deed, deedEnv, deliverTask } from "./support/cli.mjs";

const here = path.join(import.meta.dirname, "..", "board", "pulse");
const app = fs.readFileSync(path.join(here, "app.js"), "utf8");
const style = fs.readFileSync(path.join(here, "style.css"), "utf8");

// 人在这一页上要看见的东西：少了任何一格，页面上就有一块是空的。
const REQUIRED = [
  "goal",          // 这一期要做成什么（签收的尺子）
  "talk",          // 讨论：原文与「原文未进账本」的哈希
  "background",    // 项目不变的那几句（deed project --background）
  "declaration",   // 形状与层：项目的结构上下文
  "lastActivity",  // 这一期最后一次有事实的时刻
  "gate",          // 这一期自己那一格签收闸
  "blockers",      // 缺口逐条
  "criteria",      // 每条标准（签收前要验的点）
  "deliveries",    // 最后一次交付
  "segments",      // 段
  "phases",        // 计划段（筛选用的那一条）
  "signBy",        // 这个工作区允许谁签收：页面那句话跟着它走
];

// 后端给了、页面确实没读的：不是漏，是还没上页。每一格写清理由，新加一格不写就红。
const ALLOWED = {
  project: {
    stateLabel: "状态的中文由 app.js 的 ST 表按 state 出，模型这一格是给别的读者留的",
    registeredAt: "登记时刻只在入口名单里有意义，项目页不显示",
    team: "单人还是多 agent 目前只在命令面（deed settings）起作用，页面还没有按它分支的视图",
  },
  dossier: {
    nameHistory: "改名历史还没上页：现在只显示当前那个名字",
    goalHistory: "目标历史同上",
    docs: "模型这一格恒为 null（计划文档的路径还没接进来）",
  },
  segment: {
    plannedAt: "段是排出来的（plan），这个时刻只用于排序，页面不显示",
    counts: "段的条数由页面自己从 tasks 数，模型这一格给命令行用",
  },
  task: { reviewFiles: "审查者拿到的文件清单只在审查清单里用，条目详情不显示" },
  gate: {},
};

const model = () => {
  const root = workspace("panel-contract");
  assert.equal(boot(root, "这一期要做成什么：让模型与页面对齐").status, 0);
  addTask(root, "一条要验的点", '看："a"');
  assert.equal(deliverTask(root, "T1", "写了一").status, 0);
  deed(root, "say", "--from", "dsh:contract:1", "先说一句");
  // 声明成一个项目才有「不变的那几句」：background 与前缀一起写，形状由 --shape 说清。
  assert.equal(deed(root, "project", "--shape", "software", "--background", "一个用来验面板契约的工作区").status, 0);
  return modelOf(root).projects[0];
};

test("the page reads what the model gives, and the model gives what the page needs", () => {
  const p = model();
  const d = p.dossiers[0];
  const s = d.segments[0];
  const t = s.tasks[0];
  const kinds = { project: p, dossier: d, segment: s, task: t, gate: d.gate };
  for (const [kind, one] of Object.entries(kinds)) {
    const fields = Object.keys(one);
    const unread = fields.filter((name) => !app.includes("." + name));
    assert.deepEqual(
      unread.sort(),
      Object.keys(ALLOWED[kind] ?? {}).sort(),
      kind + " 里有一格没人读：要么在 app.js 里显示它，要么在 ALLOWED 里写清为什么还不上页",
    );
  }
  for (const name of REQUIRED) assert.ok(app.includes("." + name), "页面必须读到 ." + name);
});

test("the two lines the page cannot fake have a place: the sign gate and the background", () => {
  const p = model();
  // 签收屏那句话跟着设置走：sign: agent 时页面不能还写「agent 不能替你按」。
  assert.match(app, /signBy === "agent"/u, "签收提示按 signBy 分支");
  // 项目背景是不变的那几句，必须在项目页抬头，不在右栏深处。
  assert.match(app, /class="pxline"/u, "项目背景有自己的一行");
  assert.match(style, /\.pxline\{/u, "那一行有样式");
  // 讨论与验收在页内展开：右栏不再承担这两个面。
  assert.match(app, /class="secface"/u);
  assert.match(style, /\.secface\{/u);
});


// 键盘路径的三条：跳过链接不进路由器、签收不设字数要求、右栏打开时焦点落在它身上。
// 这三条都是真按过一遍 Tab 才发现的（跳过链接从前把 "没有这个地址" 那一页送到人眼前）。
test("the keyboard path does not detour through the router, and signing has no length rule", () => {
  const html = fs.readFileSync(path.join(here, "index.html"), "utf8");
  assert.match(html, /class="skip" href="#stage"/u, "跳过链接还在，用锚点而不是一条地址");
  assert.match(app, /querySelector\("\.skip"\)/u, "它被接住了：只把焦点送到主视图");
  assert.match(app, /event\.preventDefault\(\);[\s\S]{0,200}view\.focus\(\)/u);
  assert.doesNotMatch(app, /value\.trim\(\)\.length < 4/u, "签收原话是可选的：字数不产生信息");
  assert.match(app, /dockEl\.tabIndex = -1/u, "右栏打开时焦点落到它身上，Esc 才收得回去");
});

// 静态快照：/pulse/?live=off 不订阅 /events。无头浏览器等不到「网络空闲」，
// 没有这一格，版式核对就永远停在「打开不了」上。
test("a page can be rendered without the live stream, so headless checks can finish", () => {
  assert.match(app, /get\("live"\) === "off"/u);
});

// agent 拿到的全部世界是回执：成功有形状（--json），失败也有形状（DEED_ERROR_JSON=1）。
// 下一步那一格必须带分派键——按中文去猜「这是签收还是交付」是最不牢的一种耦合。

// 看的那一组（state / session / check / diff）都要有机器形状：agent 拿到的全部世界是这几行。
test("every read verb in the watch group can answer in one line of JSON", () => {
  const cwd = workspace("read-json");
  assert.equal(boot(cwd, "读那几行").status, 0);
  assert.equal(deed(cwd, "task", "add", "一", "--criteria", '看："一"').status, 0);
  fs.writeFileSync(path.join(cwd, "a.txt"), "a\n");
  assert.equal(deed(cwd, "task", "done", "T1", "--claim", "写了 a.txt").status, 0);
  // 机器形状有两种排法：一行（task show / diff）与缩进过的整份（state）。两种都按「整段就是 JSON」读。
  const raw = (args) => deed(cwd, ...args).stdout.trim();
  const one = (args) => {
    const text = raw(args);
    try {
      return JSON.parse(text);
    } catch {
      return JSON.parse(text.split("\n").at(-1));
    }
  };
  assert.ok(Array.isArray(one(["session", "--json"]).sessions), "session --json 给档案库");
  assert.equal(typeof one(["state", "--json"]).next.kind, "string");
  const diff = one(["diff", "T1", "--json"]);
  assert.deepEqual(diff.paths, ["a.txt"], "diff --json 给路径与加减行数");
  assert.equal(one(["check", "--json"]).ok !== undefined || Array.isArray(one(["check", "--json"]).items ?? []), true);
});

test("the machine reading of a step carries the step's kind, and failures have a shape too", () => {
  const cwd = workspace("machine-shape");
  boot(cwd, "机器读的那几行");
  const state = JSON.parse(deed(cwd, "state", "--json").stdout);
  assert.equal(typeof state.next.kind, "string", "下一步要有分派键");
  assert.ok(state.next.command || state.next.who === "user", "要么给命令，要么说清是等人");
  const bad = deedEnv({ DEED_ERROR_JSON: "1" }, cwd, "claim", "T999");
  assert.equal(bad.status, 1);
  const line = bad.stdout.trim().split("\n").filter((one) => one.startsWith("{")).at(-1);
  assert.equal(JSON.parse(line).ok, false);
  assert.match(JSON.parse(line).error, /T999/u);
});

// 只有一期待签时，收起的块把唯一的签收按钮藏在「待签收 1 份」这一行字后面：
// 人看到的是标题，找不到能按的东西（这一条是「无法签收」报上来的那个现场）。
test("the bulk sign block starts expanded, even for a single pending dossier", () => {
  assert.match(app, /'<details class="bulksign" open>'/u, "待签块从展开态开始");
  assert.doesNotMatch(app, /pending\.length > 1 \? " open" : ""/u, "别再把展开条件挂在待签数上");
});
