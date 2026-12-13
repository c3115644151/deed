// 账本只有一个入口：lib/record 的 record / recordMany，闸在 core/policy/gate/write。
// 这里看住的是「门本身」——命令面与面板都从这条路过，任何一边少了闸，这两条用例会红。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { workspace } from "./support/lib.mjs";
import { record, recordMany } from "../lib/record.mjs";
import { readEvents } from "../lib/store.mjs";
import { deed, addTask, deliverTask, startReview, globalDir , boot} from "./support/cli.mjs";

const bare = (name) => {
  const cwd = workspace(name);
  const dir = globalDir(cwd);
  fs.mkdirSync(dir, { recursive: true });
  const turn = { v: 1, at: new Date().toISOString(), k: "turn", s: null, who: "user", said: "开始" };
  fs.writeFileSync(path.join(dir, "2026-11.jsonl"), JSON.stringify(turn) + "\n", "utf8");
  return cwd;
};

// 没有设置基线就往里写：两个入口都拒，而且一个字都不落。
test("a ledger that was never bound refuses both entries", () => {
  const cwd = bare("record-unbound");
  const before = readEvents(cwd).length;
  assert.throws(() => record(cwd, () => ({ k: "turn", s: null, who: "user", said: "再来一句" })), /还没接 deed/u);
  assert.throws(
    () => recordMany(cwd, () => [{ k: "turn", s: null, who: "user", said: "a" }, { k: "turn", s: null, who: "user", said: "b" }]),
    /还没接 deed/u,
  );
  assert.equal(readEvents(cwd).length, before, "被拒的动作一个字也不进账本");
  // init 走的就是这一条：落设置是唯一允许在没接过的目录里写的东西。
  const written = record(cwd, () => ({ k: "config.change", s: null, key: "review", from: null, to: { required: [], exempt: [] }, why: "基线", by: "agent" }));
  assert.equal(written.ev.k, "config.change");
});

// 一次只交一条也是这扇门的规矩：一次 submit 只量了一次差，两条交付共用同一份
// 「改了什么」，读账本的人再也分不出哪一处改动属于哪一条。
// 这条原来只写在 cli/submit/finish.mjs 里——手写一行、或别的通道，绕得过去。
test("two deliveries in one batch are refused at the door, not only in the command", () => {
  const cwd = workspace("record-two-dones");
  const started = boot(cwd, "开始");
  assert.equal(started.status, 0, "这条量的是门，不是 init：没接上就说不清测到了什么" + (started.stderr || ""));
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
  assert.equal(readEvents(cwd).length, before, "半批也不该写入账本");
});