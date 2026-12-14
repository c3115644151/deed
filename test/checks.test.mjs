import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CHECKS, checkAll, projectState } from "../core/mechanisms/executors/checks.mjs";

const here = fileURLToPath(import.meta.url);

// 体检层是纯的：同样的账本 + 同样的目录快照，永远得到同样的结论。
// 这三条检查是这张表的第一批；以后每点亮一条机制，就在 CHECKS 里多一行。
const doc = (project = null) => ({
  v: 1,
  sessions: [{ id: "S01", turns: [] }],
  changes: [],
  config: { review: { required: [], exempt: [] } },
  project,
});

// 三条"deed 自己的结构"检查只在这个工作区是 deed 时成立：fixtures 默认带 self。
const tree = (files, imports = [], plan = true, extra = {}) => ({
  files,
  imports,
  plan,
  self: true,
  // 地图默认覆盖这些 fixture 文件（检查 tree 那条要的是「目录 ↔ 地图」对上）；
  // 传 map: null 表示「还没生成地图」，那时那条检查说 na，而不是判通过。
  map: files.slice(),
  ...extra,
});
const declared = (extra = {}) => ({
  shape: "software",
  background: "一个本地工具，给一个人用；不碰网络。",
  layers: [
    { role: "core", dir: "core", mayImport: [] },
    { role: "app", dir: "app", mayImport: ["core"] },
  ],
  extras: [],
  ...extra,
});

// 一条检查如果从来没有红过，它就只是个装饰：谁也不知道它到底判不判。
// 这里要求每条检查都写清"哪条用例把它弄红过"——加新检查就得同时写这条，不许只登记。
const RED = {
  workspace: "a ledger that cannot be read turns the first check red, before anything else",
  shape: "a software project that is missing a required role says which one",
  background: "an empty background is a failure: signing would have no ruler",
  "system-layers": "a dependency that points the wrong way is red, with the edge",
  "file-size": "a branch count over the limit is red, and it names the file",
  registry: "every event kind has a handler, and a handler without a kind is red too",
  "free-names": "a name that was left behind turns the import check red, and it names the file",
  tree: "a directory nobody claims is reported, and extras is how you say it does not belong",
  duplicates: "a function body copied into a second file turns the duplicate check red",
  "state-owners": "a field written by a module the declaration does not name turns the entry red",
  trash: "a stray temp directory in the repo root is red, because deleting it would stop being safe",
  ignored: "a path that is ignored but still tracked is red: the two sides of the same sentence have to agree",
  areas: "a file outside every declared area turns the area check red, and the detail names it",
};

// 范围缩得对不对，靠这张清单看着：区外有文件就红，而且点名是哪一个。
test("a file outside every declared area turns the area check red, and the detail names it", () => {
  const loose = checkAll(doc(declared({ areas: [{ dir: "core" }] })), tree(["core/a.mjs", "app/b.mjs"], [], true, {}));
  const one = loose.find((x) => x.id === "areas");
  assert.equal(one.verdict, "fail");
  assert.match(one.detail, /app\/b\.mjs/u, "点名漏在外面的那一个");
  const covered = checkAll(doc(declared({ areas: [{ dir: "core" }, { dir: "app" }] })), tree(["core/a.mjs", "app/b.mjs"], [], true, {}));
  assert.equal(covered.find((x) => x.id === "areas").verdict, "pass", "每个文件都有归属就通过");
});

test("each check has a test that makes it red", () => {
  const ids = CHECKS.map((one) => one.id);
  const missing = ids.filter((id) => !Object.hasOwn(RED, id));
  assert.deepEqual(missing, [], "新检查要同时写明哪条用例把它弄红过");
  const stale = Object.keys(RED).filter((id) => !ids.includes(id));
  assert.deepEqual(stale, [], "登记表里不该留着已经删掉的检查");
  const names = new Set([...readFileSync(here, "utf8").matchAll(/^test\("(.+?)"/gmu)].map((hit) => hit[1]));
  for (const [id, name] of Object.entries(RED))
    assert.ok(names.has(name), id + " 指的那条用例不在这个文件里：" + name);
});

test("a function body copied into a second file turns the duplicate check red", () => {
  const copied = tree(["core/a.mjs", "core/b.mjs"], [], true, { freeNames: {}, duplicates: [["core/a.mjs:f", "core/b.mjs:f"]] });
  const one = checkAll(doc(software()), copied).find((x) => x.id === "duplicates");
  assert.equal(one.verdict, "fail", "同一段逻辑抄到第二处要红");
  assert.match(one.detail, /core\/a\.mjs:f/u, "要点名是哪两份");
  const clean = checkAll(doc(software()), tree(["core/a.mjs"], [], true, { freeNames: {}, duplicates: [] })).find((x) => x.id === "duplicates");
  assert.equal(clean.verdict, "pass", "没有第二处就通过");
});

test("a field written by a module the declaration does not name turns the entry red", () => {
  const clean = tree(["core/facts/task-state.mjs", "core/replay/reducers/work.mjs"], [], true, {
    writes: { "core/facts/task-state.mjs": ["status"] },
  });
  assert.equal(checkAll(doc(software()), clean).find((x) => x.id === "state-owners").verdict, "pass", "写者就是声明的那个模块时通过");

  const dirty = tree(["core/facts/task-state.mjs", "core/replay/reducers/work.mjs"], [], true, {
    writes: { "core/replay/reducers/work.mjs": ["status"] },
  });
  const one = checkAll(doc(software()), dirty).find((x) => x.id === "state-owners");
  assert.equal(one.verdict, "fail", "声明之外的模块写同一个字段要红");
  assert.match(one.detail, /work.mjs 写了 status/u, "要点名是哪个文件写了哪个字段");
});

test("a stray temp directory in the repo root is red, because deleting it would stop being safe", () => {
  const dirty = tree(["core/a.mjs", "undefined/temp/x"], [], true, { freeNames: {} });
  const one = checkAll(doc(software()), dirty).find((x) => x.id === "trash");
  assert.equal(one.verdict, "fail", "仓库里另建的临时目录要红");
  assert.match(one.detail, /undefined/u, "要点名是哪一个");
  const clean = checkAll(doc(software()), tree(["core/a.mjs"], [], true, { freeNames: {} })).find((x) => x.id === "trash");
  assert.equal(clean.verdict, "pass", "只有一个根时通过");
  // 同一个问题两处判会走散：shape 认 extras，这条也必须认——「我认下的顶层目录」不是临时根。
  const claimed = { ...software(), extras: ["notes"] };
  const declared = checkAll(doc(claimed), tree(["core/a.mjs", "notes/x.txt"], [], true, { freeNames: {} })).find((x) => x.id === "trash");
  assert.equal(declared.verdict, "pass", "写进 extras 的顶层目录不算临时根");
  // 反向：extras 里的目录还是要在盘上（认下的是「不参与结构」，不是「可以不存在」）。
  const notYet = checkAll(doc(claimed), tree(["core/a.mjs"], [], true, { freeNames: {} })).find((x) => x.id === "trash");
  assert.equal(notYet.verdict, "pass", "另一个方向由 shape 检查管，这条不替它判");
});

// 规矩不是名单：顶层目录要么有被 git 跟踪的文件，要么是这套东西自己的系统目录。
// 名字叫什么不重要——%SystemDrive%、.shots、.deed-test 都是同一类事，名单永远追不上新的那一个。
test("a top-level directory with nothing tracked is a stray root, whatever it is called", () => {
  const dirty = tree(["core/a.mjs", "%SystemDrive%/temp/x", ".archify/out/y"], [], true, { freeNames: {}, trackedTops: ["core", ".deed", ".tmp"] });
  const one = checkAll(doc(software()), dirty).find((x) => x.id === "trash");
  assert.equal(one.verdict, "fail");
  assert.match(one.detail, /%SystemDrive%/u);
  assert.match(one.detail, /\.archify/u, "不认名字：直接看不出来的那个也点名");
  const clean = tree(["core/a.mjs", ".tmp/x", ".deed/y"], [], true, { freeNames: {}, trackedTops: ["core", ".deed", ".tmp"] });
  assert.equal(checkAll(doc(software()), clean).find((x) => x.id === "trash").verdict, "pass");
});


// 「写了不进版本库」与「真的没进去」是同一句话的两面。加了一条 ignore、忘了
// git rm --cached，两边就漂开：读 .gitignore 的以为它没被提交，翻历史的每次都看见它。
test("a path that is ignored but still tracked is red: the two sides of the same sentence have to agree", () => {
  const dirty = tree(["core/a.mjs"], [], true, { freeNames: {}, ignoredTracked: [".deed/debug/2026-11.jsonl"] });
  const one = checkAll(doc(software()), dirty).find((x) => x.id === "ignored");
  assert.equal(one.verdict, "fail");
  assert.match(one.detail, /\.deed\/debug\/2026-11\.jsonl/u, "要点名是哪一份");
  assert.match(one.fix, /git rm -r --cached/u, "修法只有那一步");
  const clean = tree(["core/a.mjs"], [], true, { freeNames: {}, ignoredTracked: [] });
  assert.equal(checkAll(doc(software()), clean).find((x) => x.id === "ignored").verdict, "pass");
  // 问不到 git 时是不适用，不是「没被跟踪」：没有那一份声明，就没有两面可对。
  const blind = tree(["core/a.mjs"], [], true, { freeNames: {}, ignoredTracked: null });
  assert.equal(checkAll(doc(software()), blind).find((x) => x.id === "ignored").verdict, "na");
});

test("the registry is an ordered list of named checks", () => {
  assert.deepEqual(
    CHECKS.map((one) => one.id),
    ["workspace", "shape", "background", "system-layers", "file-size", "registry", "free-names", "duplicates", "state-owners", "trash", "ignored", "areas", "tree"],
    "顺序就是它们成立的顺序：能记账 → 树对不对 → 背景写没写",
  );
  for (const one of CHECKS) {
    assert.equal(typeof one.judge, "function", one.id + " 要有一条判定");
    assert.ok(one.fix && one.fix.length > 0, one.id + " 要有修法");
    assert.ok(one.capability && one.capability.length > 0, one.id + " 要说清解锁什么");
  }
});

test("without a project, only the workspace check applies", () => {
  // 默认判定范围是「只跑接管得了的那三条」，这里要的是全表，显式说要全部的。
  const state = projectState(doc(), tree([]), { ok: true }, { stands: false });
  assert.equal(state.declared, false);
  assert.equal(state.missing.length, 0, "不适用不算未结项");
  // 第 11 格是 ignored：没有 .gitignore 可对（这次没带 tree 的 ignoredTracked），它不适用。
  // 第 13 格是 tree（地图对账）：快照里没有地图，它说"还没有地图"，不判通过也不判失败。
  assert.deepEqual(checkAll(doc(), tree([], [], true, { map: null })).map((one) => one.verdict), ["pass", "na", "na", "pass", "na", "na", "na", "pass", "pass", "pass", "na", "na", "na"]);
  // 用户工作区不该被 deed 自己的分层判：那些只对 deed 自己成立的都显示 na。
  // 「同一条逻辑没有第二处」例外：它的标准对任何 JS 工作区都成立，所以照判（这里是 pass）。
  const user = checkAll(doc(), tree([], [], true, { self: false })).map((one) => one.verdict);
  assert.deepEqual(user, ["pass", "na", "na", "na", "na", "na", "na", "pass", "pass", "na", "na", "na", "pass"], "不当成 deed 时结构类不适用；同形函数体与地图对账照判");
  // 地图生成之后它就对账：差一个文件就红（下面这条用例专门验它）。
});

test("a declared project passes when the tree keeps the declared directions", () => {
  const state = projectState(
    doc(declared({ layers: [
      { role: "core", dir: "core", mayImport: [] },
      { role: "app", dir: "app", mayImport: ["core"] },
      { role: "tests", dir: "tests", mayImport: ["core", "app"] },
    ] })),
    tree(["core/a.mjs", "app/b.mjs", "tests/c.test.mjs"], [{ from: "app/b.mjs", to: "core/a.mjs" }]),
    { ok: true },
    { stands: false },
  );
  assert.equal(state.declared, true);
  assert.equal(state.passed, 13);
  assert.deepEqual(state.missing, []);
});

test("a reversed import is a structural failure, and it says which edge", () => {
  const list = checkAll(
    doc(declared({ layers: [
      { role: "core", dir: "core", mayImport: [] },
      { role: "app", dir: "app", mayImport: ["core"] },
      { role: "tests", dir: "tests", mayImport: ["core", "app"] },
    ] })),
    tree(["core/a.mjs", "app/b.mjs", "tests/c.test.mjs"], [{ from: "core/a.mjs", to: "app/b.mjs" }]),
  );
  const shape = list.find((one) => one.id === "shape");
  assert.equal(shape.verdict, "fail");
  assert.match(shape.detail, /core → app/u);
  assert.match(shape.fix, /deed project/u, "未通过要给一条能跑的修法");
});

// 方向只有一个口径：项目声明。把 board → cli 声明成允许，同一条反向依赖就不再红——
// 反过来说，检查若自带一张表、不跟声明走，它量的就不是这个项目的结构。
test("the declaration decides the direction, not the built-in table", () => {
  const reversed = [{ from: "board/b.mjs", to: "cli/c.mjs" }];
  const strict = checkAll(doc(null), tree(["board/b.mjs", "cli/c.mjs"], reversed)).find((one) => one.id === "system-layers");
  assert.equal(strict.verdict, "fail", "没有声明时按内置方向判：board 不许引 cli");
  const loose = checkAll(
    doc(declared({ layers: [
      { role: "core", dir: "core", mayImport: [] },
      { role: "app", dir: "cli", mayImport: ["core"] },
      { role: "board", dir: "board", mayImport: ["core", "app"] },
    ] })),
    tree(["board/b.mjs", "cli/c.mjs", "core/a.mjs"], reversed),
  ).find((one) => one.id === "system-layers");
  assert.equal(loose.verdict, "pass", "声明说 board 可以引 app（cli），这条边就不算反向");
});

test("a declared layer that is not on disk fails, and says which one", () => {
  const list = checkAll(
    // 开了工才谈得上「声明的目录在不在盘上」：没开工的仓库连文件都没有，那一项只印出来不判红。
    { ...doc(declared({ layers: [
      { role: "core", dir: "core", mayImport: [] },
      { role: "app", dir: "app", mayImport: ["core"] },
      { role: "tests", dir: "tests", mayImport: ["core", "app"] },
    ] })), sessions: [{ id: "S01", turns: [], tasks: [{ id: "T1" }] }] },
    tree(["core/a.mjs", "tests/c.test.mjs"]),
  );
  const shape = list.find((one) => one.id === "shape");
  assert.equal(shape.verdict, "fail");
  assert.match(shape.detail, /app/u);
});

test("an empty background is a failure: signing would have no ruler", () => {
  const list = checkAll(doc(declared({ background: "   " })), tree(["core/a.mjs", "app/b.mjs"]));
  const background = list.find((one) => one.id === "background");
  assert.equal(background.verdict, "fail");
});



const software = (extra = {}) => declared({
  layers: [
    { role: "core", dir: "core", mayImport: [] },
    { role: "app", dir: "app", mayImport: ["core"] },
    { role: "tests", dir: "tests", mayImport: ["core", "app"] },
  ],
  ...extra,
});

test("a ledger that cannot be read turns the first check red, before anything else", () => {
  const list = checkAll(null, null, { ok: false, why: "第 3 行不是合法 JSON" });
  assert.equal(list[0].verdict, "fail");
  assert.match(list[0].detail, /第 3 行/u);
  // 账本读不动时连"这个工作区是不是项目"都无从谈起：状态只说这一条红，不报通过率。
  const state = projectState(null, null, { ok: false, why: "第 3 行不是合法 JSON" });
  assert.equal(state.declared, false);
  assert.equal(state.checks[0].verdict, "fail");
});

test("a name that was left behind turns the import check red, and it names the file", () => {
  const left = tree(["core/a.mjs"], [], true, { freeNames: { "core/a.mjs": ["stamp0"] } });
  const one = checkAll(doc(software()), left).find((x) => x.id === "free-names");
  assert.equal(one.verdict, "fail", "用了仓库别处导出的名字却没带过来，要红");
  assert.match(one.detail, /core\/a\.mjs 用了 stamp0/u, "要说清哪个文件用了哪个名字");
  const clean = checkAll(doc(software()), tree(["core/a.mjs"], [], true, { freeNames: {} })).find((x) => x.id === "free-names");
  assert.equal(clean.verdict, "pass", "没有漏的就通过");
});

test("the standing falls back when the tree moves: it is a value, not a badge", () => {
  const before = projectState(doc(software()), tree(["core/a.mjs", "app/b.mjs", "tests/c.test.mjs"]), { ok: true }, { stands: false });
  assert.equal(before.passed, 13);
  const after = projectState(
    doc(software()),
    tree(["core/a.mjs", "app/b.mjs", "tests/c.test.mjs"], [{ from: "core/a.mjs", to: "app/b.mjs" }]),
    { ok: true },
    { stands: false },
  );
  assert.equal(after.passed, 12);
  assert.ok(after.missing.includes("文件树符合范式"), after.missing.join("、"));
});

// 结构检查对着范式的"格"来判：一类项目至少要有的角色，目录名可以不同。
test("a software project that is missing a required role says which one", () => {
  const thin = declared({
    layers: [
      { role: "core", dir: "core", mayImport: [] },
      { role: "app", dir: "app", mayImport: ["core"] },
    ],
  });
  const shape = checkAll(doc(thin), tree(["core/a.mjs", "app/b.mjs"])).find((one) => one.id === "shape");
  assert.equal(shape.verdict, "fail");
  assert.match(shape.detail, /缺这1格：tests/u);
});

test("a directory nobody claims is reported, and extras is how you say it does not belong", () => {
  const before = checkAll(doc(software()), tree(["core/a.mjs", "app/b.mjs", "tests/c.test.mjs", "scripts/d.mjs"]))
    .find((one) => one.id === "shape");
  assert.equal(before.verdict, "fail");
  assert.match(before.detail, /没有归属：scripts/u, "盘上多出来的目录要有人认领，或者被显式排除");
  const after = checkAll(doc(software({ extras: ["scripts"] })), tree(["core/a.mjs", "app/b.mjs", "tests/c.test.mjs", "scripts/d.mjs"]))
    .find((one) => one.id === "shape");
  assert.equal(after.verdict, "pass");
});

// 格在不在按 role 判，不按目录名判：一个仓库把可执行那层叫 cli 还是 app 是它的历史，
// 不是它缺了一类东西。偏离照旧印出来，让读的人看得见——但不因此判它结构不成立。
test("a paradigm role may be served by a differently named directory, and the deviation is printed", () => {
  const renamed = declared({
    layers: [
      { role: "core", dir: "core", mayImport: [] },
      { role: "app", dir: "cli", mayImport: ["core"] },
      { role: "tests", dir: "test", mayImport: ["core", "app"] },
    ],
  });
  const shape = checkAll(doc(renamed), tree(["core/a.mjs", "cli/b.mjs", "test/c.test.mjs"], [{ from: "cli/b.mjs", to: "core/a.mjs" }]))
    .find((one) => one.id === "shape");
  assert.equal(shape.verdict, "pass", shape.detail);
  assert.match(shape.detail, /app 用 cli/u, "偏离要印出来");
  assert.match(shape.detail, /tests 用 test/u);
});
// 改名可以，消掉一格不行：格缺了照旧红。
test("a paradigm role still cannot go missing just because another directory was declared", () => {
  const short = declared({
    layers: [
      { role: "core", dir: "core", mayImport: [] },
      { role: "app", dir: "cli", mayImport: ["core"] },
    ],
  });
  const shape = checkAll(doc(short), tree(["core/a.mjs", "cli/b.mjs"], [{ from: "cli/b.mjs", to: "core/a.mjs" }]))
    .find((one) => one.id === "shape");
  assert.equal(shape.verdict, "fail");
  assert.match(shape.detail, /缺这1格：tests/u);
});
test("a paradigm role cannot be swept into extras either", () => {
  const hid = software({ extras: ["tests"] });
  const shape = checkAll(doc(hid), tree(["core/a.mjs", "app/b.mjs", "tests/c.test.mjs"])).find((one) => one.id === "shape");
  assert.equal(shape.verdict, "fail");
  assert.match(shape.detail, /不能当成 extras 藏起来：tests/u);
});

test("the structure is not a set of empty folders: the plan and the tests must really exist", () => {
  const started = { ...doc(software()), sessions: [{ id: "S01", turns: [], tasks: [{ id: "T1" }] }] };
  const noPlan = checkAll(started, tree(["core/a.mjs", "app/b.mjs", "tests/c.test.mjs"], [], false)).find((one) => one.id === "shape");
  assert.equal(noPlan.verdict, "fail");
  assert.match(noPlan.detail, /清单不成立/u);
  const noTest = checkAll(started, tree(["core/a.mjs", "app/b.mjs", "tests/c.mjs"])).find((one) => one.id === "shape");
  assert.equal(noTest.verdict, "fail");
  assert.match(noTest.detail, /tests 格里没有一个测试文件/u);
});

test("a project that opted out of structure says so instead of passing it", () => {
  const list = checkAll(doc(declared({ shape: "free", layers: [] })), null);
  assert.deepEqual(
    list.map((one) => one.verdict),
    ["pass", "na", "pass", "na", "na", "na", "na", "na", "na", "na", "na", "na", "na"],
    "不适用就是 na：它没通过，只是这条对它不成立",
  );
});

// ---- 系统结构那三条：它们是 deed 自己的检查，与"这个工作区是不是项目"无关 ----------

test("a branch count over the limit is red, and it names the file", () => {
  const stats = [
    { file: "cli/verbs/wide.mjs", lines: 90, branches: 14 },
    { file: "cli/verbs/narrow.mjs", lines: 90, branches: 5 },
  ];
  const one = checkAll(doc(software()), tree(["core/a.mjs"], [], true, { stats })).find((x) => x.id === "file-size");
  assert.equal(one.verdict, "fail");
  assert.match(one.detail, /wide\.mjs 分支 14>10/u);
  assert.doesNotMatch(one.detail, /narrow/u, "没超的不该出现");
});

test("a file that is long but has few branches is only listed, not failed", () => {
  const stats = [{ file: "cli/verbs/long.mjs", lines: 400, branches: 6 }];
  const one = checkAll(doc(software()), tree(["core/a.mjs"], [], true, { stats })).find((x) => x.id === "file-size");
  assert.equal(one.verdict, "pass");
  assert.match(one.detail, /行数超限 1 个/u, "软指标只列出来");
});

test("a dependency that points the wrong way is red, with the edge", () => {
  const list = checkAll(
    doc(software()),
    tree(["core/a.mjs", "cli/b.mjs"], [{ from: "core/a.mjs", to: "cli/b.mjs" }]),
  );
  const one = list.find((x) => x.id === "system-layers");
  assert.equal(one.verdict, "fail");
  assert.match(one.detail, /core\/a\.mjs → cli/u);
});

test("tests may import anything: they are users of the structure, not part of it", () => {
  const one = checkAll(doc(software()), tree(["core/a.mjs"], [{ from: "test/x.test.mjs", to: "board/render.mjs" }])).find(
    (x) => x.id === "system-layers",
  );
  assert.equal(one.verdict, "pass", one.detail);
});

test("every event kind has a handler, and a handler without a kind is red too", () => {
  const ok = checkAll(
    doc(software()),
    tree(["core/a.mjs"], [], true, { eventKinds: ["turn", "task.add"], foldCases: ["turn", "task.add"], reducerKinds: [] }),
  ).find((x) => x.id === "registry");
  assert.equal(ok.verdict, "pass");
  const missing = checkAll(
    doc(software()),
    tree(["core/a.mjs"], [], true, { eventKinds: ["turn", "task.add"], foldCases: ["turn"], reducerKinds: [] }),
  ).find((x) => x.id === "registry");
  assert.equal(missing.verdict, "fail");
  assert.match(missing.detail, /task\.add/u);
  const extra = checkAll(
    doc(software()),
    tree(["core/a.mjs"], [], true, { eventKinds: ["turn"], foldCases: ["turn", "ghost.kind"], reducerKinds: [] }),
  ).find((x) => x.id === "registry");
  assert.equal(extra.verdict, "fail");
  assert.match(extra.detail, /ghost\.kind/u);
});

// 登记表与目录不能脱节：一条检查一个文件（core/checks/<id>.mjs），两边一一对上。
// 少了这一条，删掉一个文件而忘了删表里的那一行，体检会安静地少一条规矩。
test("every registered check is one file, and every file is registered", () => {
  const dir = path.join(import.meta.dirname, "..", "core", "checks");
  const files = fs.readdirSync(dir).filter((one) => one.endsWith(".mjs") && one !== "shared.mjs" && one !== "catalog.mjs").map((one) => one.replace(/\.mjs$/u, "")).sort();
  assert.deepEqual(files, CHECKS.map((one) => one.id).slice().sort(), "表里的 id 与目录里的文件是同一批");
});

// 「一片状态只有一个写者」现在要求名字有交代：要么有主（OWNERS），要么写进 NOT_STATE 说清它不是状态。
// 账本层（core/）写了第三个名字就红——真状态藏在一个没人认的名字底下，比写错人更难查；
// 通道与界面自己的局部名只列不判（逼着人给每个局部变量登记等于往表里塞假行）。
test("every name written by the ledger layer is accounted for: owned, or explained", () => {
  const mystery = tree(["core/a.mjs"], [], true, { freeNames: {}, writes: { "core/facts/task-state.mjs": ["status", "zzz_unknown"] } });
  const one = checkAll(doc(software()), mystery).find((x) => x.id === "state-owners");
  assert.equal(one.verdict, "fail", "账本层写了没人交代的字段：红");
  assert.match(one.detail, /zzz_unknown/u, "并点名是哪个字段");
  assert.match(String(one.fix ?? ""), /NOT_STATE/u, "并给出两条出路中的一条");
  const explained = tree(["core/a.mjs"], [], true, { freeNames: {}, writes: { "core/facts/task-state.mjs": ["status"] } });
  assert.equal(checkAll(doc(software()), explained).find((x) => x.id === "state-owners").verdict, "pass", "交代过的照旧过");
  const wrong = tree(["core/a.mjs"], [], true, { freeNames: {}, writes: { "core/policy/x.mjs": ["status"] } });
  assert.equal(checkAll(doc(software()), wrong).find((x) => x.id === "state-owners").verdict, "fail", "登记过的字段写错人照旧红");
  const channelOnly = tree(["core/a.mjs"], [], true, { freeNames: {}, writes: { "cli/verbs/x.mjs": ["picked"] } });
  const loose = checkAll(doc(software()), channelOnly).find((x) => x.id === "state-owners");
  assert.equal(loose.verdict, "pass", "通道自己的局部名不判");
  assert.match(loose.detail, /picked/u, "但要列出来");
});

// 还没开工的一期不该被判不过：清单是第一条条目落下来时才有的事，拿它当入场券等于把因果倒过来。
// （初始化那一步就卡在这：干净仓库怎么都过不了 13 条的一条。）
test("a new project with nothing started yet passes the structure check", () => {
  const files = ["core/x.mjs", "app/y.mjs", "tests/x.test.mjs"];
  const fresh = { v: 1, sessions: [{ id: "S01", turns: [], tasks: [] }], changes: [], config: null, project: software() };
  const empty = tree(files, [], false);
  const one = checkAll(fresh, empty).find((it) => it.id === "shape");
  assert.equal(one.verdict, "pass", one.detail);
  assert.match(one.detail, /清单还没写/u);
  // 有条目却没清单，仍然要红：那才是「系统读不到自己那份清单」。
  const working = { ...fresh, sessions: [{ id: "S01", turns: [], tasks: [{ id: "T1" }] }] };
  const red = checkAll(working, empty).find((it) => it.id === "shape");
  assert.equal(red.verdict, "fail");
  assert.match(red.detail, /有条目却没有可读/u);
  // 一个什么文件都还没写的仓库：格子还没写入账本，也不该红——否则干净的起点永远过不了认证。
  const bare = checkAll(fresh, tree([], [], false)).find((it) => it.id === "shape");
  assert.equal(bare.verdict, "pass", bare.detail);
  assert.match(bare.detail, /盘上还没有：core、app、tests/u);
});
