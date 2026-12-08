import test from "node:test";
import assert from "node:assert/strict";
import { launchSync } from "../lib/proc.mjs";

// 装出来的那一份是给别人用的：它不该带这个工作区自己的账本、清单与备忘。
// 反过来，入口与适配器必须在包里——少了它们，装上也跑不起来。
test("the packed artifact carries the product, not this workspace's ledger", () => {
  const run = launchSync("npm pack --dry-run --json", [], { cwd: import.meta.dirname + "/..", encoding: "utf8", shell: true });
  assert.equal(run.status, 0, String(run.stderr));
  const raw = String(run.stdout);
  const [one] = JSON.parse(raw);
  const paths = one.files.map((file) => file.path);
  const stray = paths.filter((path) => path.startsWith(".deed/") || path === ".deed");
  assert.deepEqual(stray, [], "工作区自己的账本不该进包");
  for (const must of ["cli/deed.mjs", "lib/store.mjs", "core/mechanisms/executors/checks.mjs", "adapters/dsh/index.js", "docs/DESIGN.md"])
    assert.ok(paths.includes(must), "包里必须有 " + must);
});
