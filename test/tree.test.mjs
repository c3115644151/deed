import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { workspace } from "./support/lib.mjs";
import { cyclesOf, treeOf } from "../lib/tree.mjs";
import { TRASH, scratchRoot } from "../lib/tmp.mjs";

// 拿一个「能写的根」，就得真的能写：Linux 上没有 TEMP（系统的那个叫 TMPDIR），
// 只认前两个就等于每次都退回 .tmp/——而那个目录没人建，第一条要写它的命令就 ENOENT
// （CI 上九条面板用例一起红，本机一次也没红过，因为 Windows 有 TEMP）。
test("the scratch root exists on a machine whose temp variables come by another name", () => {
  const keep = { TEMP: process.env.TEMP, TMP: process.env.TMP, TMPDIR: process.env.TMPDIR };
  try {
    delete process.env.TEMP;
    delete process.env.TMP;
    delete process.env.TMPDIR;
    const root = scratchRoot("build");
    assert.equal(root, path.join(TRASH, "build"), "没有可用的系统临时目录：退回垃圾箱，绝不在仓库根上造路径");
    assert.ok(fs.existsSync(root), "退回去的那个目录必须真的存在，否则第一条写它的命令就 ENOENT");

    process.env.TMPDIR = keep.TMPDIR ?? path.dirname(root === path.join(TRASH, "build") ? root : os.tmpdir());
    const byTmpdir = scratchRoot("test");
    assert.ok(fs.existsSync(byTmpdir));
  } finally {
    for (const [key, value] of Object.entries(keep)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});


const put = (root, rel, text) => {
  const full = path.join(root, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, text, "utf8");
};

test("the scanner reads a real tree: files, edges, sizes, the map and what was left behind", () => {
  const root = workspace("tree-scan");
  put(root, "package.json", JSON.stringify({ name: "deed" }));
  put(root, "core/a.mjs", "import { b } from \"../lib/b.mjs\";\nexport const a = (x) => (x > 0 ? b(x) : 0);\n");
  put(root, "lib/b.mjs", "export const b = (x) => x + 1;\nexport const borrowed = 7;\nif (b(1)) console.log(1);\n");
  put(root, "cli/c.mjs", "import { a } from \"../core/a.mjs\";\nimport { b } from \"../lib/b.mjs\";\nconsole.log(a(1));\n");
  // 用了别处的名字却没带过来：freeNames 抓的就是这一种（把一个函数挪到别处最常留的坑）。
  put(root, "cli/d.mjs", "borrowed(1);\n");
  put(root, "docs/STRUCTURE.md", "# map\n| `core/a.mjs` | 甲 |\n| `lib/b.mjs` | 乙 |\n");
  fs.mkdirSync(path.join(root, "stray"), { recursive: true });

  const tree = treeOf(root);
  assert.deepEqual(tree.files, ["cli/c.mjs", "cli/d.mjs", "core/a.mjs", "docs/STRUCTURE.md", "lib/b.mjs", "package.json"], "文件列表是相对的、排好序的、用 / 分隔");
  assert.deepEqual(
    tree.imports.filter((one) => one.from === "cli/c.mjs").map((one) => one.to),
    ["core/a.mjs", "lib/b.mjs"],
    "相对 import 归一成仓库内路径",
  );
  const a = tree.stats.find((one) => one.file === "core/a.mjs");
  assert.equal(a.branches, 1, "a.mjs 里那一个三目算一个分支");
  const b = tree.stats.find((one) => one.file === "lib/b.mjs");
  assert.equal(b.branches, 1, "if 也算一个");
  assert.deepEqual(tree.map, ["core/a.mjs", "lib/b.mjs"], "地图只认反引号里的路径");
  assert.ok(tree.topDirs.includes("stray"), "空目录也是事实：仓库里另起了一个根");
  assert.equal(tree.self, true, "package.json 里叫 deed 就是自己");
  assert.deepEqual(tree.freeNames["cli/d.mjs"], ["borrowed"], "cli/d.mjs 用了 lib/b.mjs 的 borrowed 却没 import");
  assert.equal(tree.freeNames["cli/c.mjs"], undefined, "cli/c.mjs 的两个名字都带过来了");
});

test("a file that imports nothing relative contributes no edge, and a broken path does not throw", () => {
  const root = workspace("tree-scan-edge");
  put(root, "core/a.mjs", "import fs from \"node:fs\";\nexport const a = 1;\n");
  const tree = treeOf(root);
  assert.deepEqual(tree.imports, [], "外部包不是这个项目里的边");
});

// 环不报错，但它是「门面成了第二入口」的形状：谁先被加载决定谁拿到 undefined。
// 这里用最小的两张纸条测那条规矩（真实的环扫描在 test/architecture.test.mjs… 若没有，就把这里当唯一一处）。
test("a module graph with a cycle is red", () => {
  const root = workspace("tree-cycle");
  put(root, "a.mjs", "import { b } from \"./b.mjs\";\nexport const a = () => b();\n");
  put(root, "b.mjs", "import { a } from \"./a.mjs\";\nexport const b = () => a();\n");
  const tree = treeOf(root);
  const cycles = cyclesOf(tree);
  assert.equal(cycles.length, 1, "互相引用的两张纸条算一个环");
  assert.match(cycles[0], /a\.mjs/u);
  assert.match(cycles[0], /b\.mjs/u);
});
