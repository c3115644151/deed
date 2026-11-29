// 账本只有一个入口：lib/record 的 record / recordMany，闸在 core/policy/gate/write。
// 这里看住的是「门本身」——命令面与面板都从这条路过，任何一边少了闸，这两条用例会红。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { workspace } from "./support/lib.mjs";
import { record, recordMany } from "../lib/record.mjs";
import { readEvents } from "../lib/store.mjs";
import { deed, addTask, deliverTask, startReview } from "./support/cli.mjs";

const bare = (name) => {
  const cwd = workspace(name);
  const dir = path.join(cwd, ".deed", "log");
  fs.mkdirSync(dir, { recursive: true });
  const turn = { v: 1, at: new Date().toISOString(), k: "turn", s: null, who: "user", said: "开始" };
  fs.writeFileSync(path.join(dir, "2026-11.jsonl"), JSON.stringify(turn) + "\n", "utf8");
  return cwd;
};

// 没有审查设置就往里写：两个入口都拒，而且一个字都不落。
test("a ledger that was never bound refuses both entries", () => {
  const cwd = bare("record-unbound");
  const before = readEvents(cwd).length;
  assert.throws(() => record(cwd, () => ({ k: "turn", s: null, who: "user", said: "再来一句" })), /还没接 deed/u);
  assert.throws(
    () => recordMany(cwd, () => [{ k: "turn", s: null, who: "user", said: "a" }, { k: "turn", s: null, who: "user", said: "b" }]),
    /还没接 deed/u,
  );
  assert.equal(readEvents(cwd).length, before, "被拒的动作一个字也不进账本");
  // init 走的就是这一条：落审查设置是唯一允许在没接过的目录里写的东西。
  const written = record(cwd, () => ({ k: "config.change", s: null, key: "review", from: null, to: { required: [], exempt: [] }, why: "基线", by: "agent" }));
  assert.equal(written.ev.k, "config.change");
});

// 冻结也走这扇门：清单发出去之后，两个入口都不许再换掉审查者手上的字节。
test("the frozen segment refuses a delivery from either entry", () => {
  const cwd = workspace("record-frozen");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "做一", "跑得通");
  deliverTask(cwd, "T1", "跑了：跑得通", { file: "a.md" });
  assert.equal(startReview(cwd, "S01.1").status, 0, "先发清单");
  const before = readEvents(cwd).length;
  assert.throws(
    // 一条形式合法的交付（指着一次改到的文件）：这样拒它的才轮到"这一段在审"那扇门，
    // 而不是事件层那句"什么也没指着"。
    () => record(cwd, () => ({ k: "task.done", s: null, id: "T1", evidence: "又跑了一遍", by: "agent", changed: ["a.md"] })),
    /在审|不能交付/u,
  );
  assert.equal(readEvents(cwd).length, before, "被拒的交付没进账本");
});

// 一次只交一条也是这扇门的规矩：一次 submit 只量了一次差，两条交付共用同一份
// 「改了什么」，读账本的人再也分不出哪一处改动属于哪一条。
// 这条原来只写在 cli/submit/finish.mjs 里——手写一行、或别的通道，绕得过去。
test("two deliveries in one batch are refused at the door, not only in the command", () => {
  const cwd = workspace("record-two-dones");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "一", "a");
  addTask(cwd, "二", "b");
  const before = readEvents(cwd).length;
  assert.throws(
    () =>
      recordMany(cwd, () => [
        { k: "task.done", s: null, id: "T1", evidence: "跑了 1", by: "agent", changed: ["a.md"] },
        { k: "task.done", s: null, id: "T2", evidence: "跑了 2", by: "agent", changed: ["b.md"] },
      ]),
    /一次只交一条/u,
  );
  assert.equal(readEvents(cwd).length, before, "半批也不该落盘");
});
