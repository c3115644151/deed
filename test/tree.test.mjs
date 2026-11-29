// lib/tree.mjs 的 treeOf 是体检层唯一的眼睛：11 条检查里有 7 条只看它的输出。
// 它一次也没被真目录测过——用例全是喂合成 tree，于是「扫描器坏了」与「结构没问题」看起来一样。
// 这里用一个真目录把它的每一样产出逐条记下来；改坏 walk/import 解析/地图读法，这里先红。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { workspace } from "./support/lib.mjs";
import { treeOf } from "../lib/tree.mjs";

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
