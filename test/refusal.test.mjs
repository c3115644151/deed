// 拒绝带着位置：同一个 not-now 可能来自冻结、排队、已关闭三道闸，类别分不开它们，
// 所以那句拒绝要指得出是哪个文件的哪一行——这是给读拒绝信息的人看的，不是统计。
import test from "node:test";
import assert from "node:assert/strict";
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
