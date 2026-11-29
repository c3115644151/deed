// 观测层：一次调用一行。这里钉的是「拒绝」这一行里那几个只记客观量的字段。
import test from "node:test";
import assert from "node:assert/strict";
import { refused, siteCounts, takeRefusal } from "../cli/trace.mjs";
import { writable } from "../core/policy/gate/write.mjs";
// 位置是「哪个文件哪一行」：同一个 not-now 可能来自冻结、排队、已关闭三道闸，类别分不开它们。
test("a refusal remembers which file raised it", () => {
  let thrown = null;
  try {
    writable({ config: null }, [{ k: "task.done" }]);
  } catch (err) {
    thrown = err;
  }
  assert.ok(thrown, "没接过的目录要被拒");
  assert.equal(thrown.code, "not-here");
  assert.match(thrown.site, /core\/policy\/gate\/write\.mjs:\d+/u, "位置指到那一条规矩所在的文件与行");
});

test("the trace keeps the site, and the report counts it", () => {
  refused("这一段在审", "not-now", "core/policy/gate/frozen.mjs:12");
  const one = takeRefusal();
  assert.deepEqual(one, { text: "这一段在审", code: "not-now", site: "core/policy/gate/frozen.mjs:12" });
  const rows = [
    { refusal: { code: "not-now", site: "core/policy/gate/frozen.mjs:12" } },
    { refusal: { code: "not-now", site: "core/policy/gate/frozen.mjs:12" } },
    { refusal: { code: "said" } },
    { refusal: null },
  ];
  assert.deepEqual(siteCounts(rows), [["core/policy/gate/frozen.mjs:12", 2]], "只数有位置的；没位置的不编一个");
});
