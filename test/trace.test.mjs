// 观测层：一次调用一行。这里钉的是「拒绝」这一行里那几个只记客观量的字段。
import test from "node:test";
import assert from "node:assert/strict";
import { refused, readTraces, siteCounts, takeRefusal } from "../cli/trace.mjs";
import { readEvents } from "../lib/store.mjs";
import { deed } from "./support/cli.mjs";
import { workspace } from "./support/lib.mjs";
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
  const sites = siteCounts(rows);
  assert.equal(sites.length, 1, "只数有位置的；没位置的不编一个");
  assert.equal(sites[0].n, 2);
});

// 「新规矩上线之后有没有立刻咬人」看一列就够：首次出现的时间与那一版的版本号。
// rows 已按时间排好（readTraces 排过），所以第一次遇到的那一行就是它最早的面貌。
test("the first time a rule bit is recorded with the build that had it", () => {
  const rows = [
    { at: "2026-11-28T01:00:00.000Z", v: "0.34.0", refusal: { site: "core/policy/gate/frozen.mjs:12" } },
    { at: "2026-11-29T01:00:00.000Z", v: "0.35.0", refusal: { site: "core/policy/gate/frozen.mjs:12" } },
    { at: "2026-11-29T02:00:00.000Z", v: "0.35.0", refusal: { site: "core/policy/gate/queued.mjs:9" } },
  ];
  const sites = siteCounts(rows);
  assert.equal(sites[0].site, "core/policy/gate/frozen.mjs:12", "次数多的排前面");
  assert.equal(sites[0].first, "2026-11-28T01:00:00.000Z", "首次出现是最早那一行");
  assert.equal(sites[0].firstV, "0.34.0", "连同那一版：哪一版开始有这条规矩");
  assert.equal(sites[0].last, "2026-11-29T01:00:00.000Z", "最近一次也记着");
  assert.equal(sites[1].firstV, "0.35.0", "另一条规矩自己的首版");
});

// 认不出的开关是最常被撞到的拒绝：它也该在观测里留一行（码 malformed）。
// 少了这一行，窗口里只数得到手写 fail() 的那些，「哪条规则在咬人」会偏。
test("a switch the command does not know is a refusal of its own kind", () => {
  const cwd = workspace("parse-refusal");
  assert.equal(deed(cwd, "init", "--said", "开始").status, 0);
  const bad = deed(cwd, "submit", "--result", "T1");
  assert.equal(bad.status, 1, "认不出的开关要拒");
  const rows = readTraces(cwd, 1);
  const last = rows.at(-1);
  assert.equal(last.code, 1);
  assert.equal(last.refusal.code, "malformed", "码说是写法不对");
  assert.match(last.refusal.text, /不认 --result/u, "原话里点了那个开关");
  assert.equal(readEvents(cwd).filter((one) => one.k !== "config.change" && one.k !== "turn" && one.k !== "reply").length, 0, "被拒的动作账本上一个字也没有");
});
