import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { MECHANISMS, CARD_DIR, loadCards } from "../core/mechanisms/registry.mjs";
import { loadExecutor, executeMechanism } from "../core/mechanisms/executor.mjs";
import { graphOf } from "../core/mechanisms/graph.mjs";
import { dispatchExecutors } from "../core/mechanisms/execute.mjs";
import { assertPorts } from "../core/mechanisms/ports.mjs";
import { deliveryRange } from "../core/mechanisms/executors/delivery.mjs";
import { portsFor } from "../lib/ports.mjs";
import { auditCard, auditMechanisms, disableImpact } from "../core/mechanisms/audit.mjs";
import { mechanismsFor } from "../core/mechanisms/dispatch.mjs";
import { defaultEnabled, resolve } from "../core/mechanisms/host.mjs";
import { promptFor, promptsForEvent } from "../core/mechanisms/executors/prompt.mjs";

// 这些用例要一个真目录来试「外部机制卡」；建了就要收，否则每跑一轮临时目录里多几个。
// 只收这一个文件建的：按前缀记名，after 里逐个删，别去扫别人建的目录。
const made = [];
const tmpDir = (prefix) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  made.push(dir);
  return dir;
};
test.after(() => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true });
});

test("every registered mechanism card is complete", () => {
  const rows = auditMechanisms();
  assert.ok(rows.length > 0);
  for (const one of rows) assert.deepEqual(one.bad, [], one.id + " 的卡不齐");
});

test("an incomplete card names the missing fields", () => {
  const one = auditCard({ id: "Bad Id", version: 0, tier: "maybe", default: "maybe", requires: [], trigger: [] });
  assert.equal(one.ok, false);
  assert.ok(one.bad.some((line) => line.includes("id")));
  assert.ok(one.bad.some((line) => line.includes("version")));
  assert.ok(one.bad.some((line) => line.includes("tier")));
  assert.ok(one.bad.some((line) => line.includes("default")));
  assert.ok(one.bad.some((line) => line.includes("trigger")));
  assert.ok(one.bad.some((line) => line.includes("fallback")));
});

test("registry ids are unique", () => {
  const ids = MECHANISMS.map((one) => one.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("built-in cards are loaded from JSON manifests", () => {
  const files = fs.readdirSync(CARD_DIR).filter((name) => name.endsWith(".json"));
  const builtin = MECHANISMS.filter((one) => one.source === "builtin");
  assert.equal(files.length, builtin.length);
  assert.deepEqual(builtin.map((one) => one.id + ".json").sort(), files.sort());
});

test("an external directory can add a mechanism card", () => {
  const dir = tmpDir("deed-mechanisms-");
  fs.writeFileSync(path.join(dir, "x-extra.json"), JSON.stringify({ id: "x-extra" }));
  const cards = loadCards({ external: [dir] });
  const one = cards.find((card) => card.id === "x-extra");
  assert.equal(one.source, dir);
  assert.equal(cards.length, MECHANISMS.length + 1);
});

test("the loader refuses a duplicate id and a broken card", () => {
  const dir = tmpDir("deed-mechanisms-");
  fs.writeFileSync(path.join(dir, "session.json"), JSON.stringify({ id: "session" }));
  assert.throws(() => loadCards({ external: [dir] }), /机制 id 重复/);
  const broken = tmpDir("deed-mechanisms-");
  fs.writeFileSync(path.join(broken, "x.json"), "{");
  assert.throws(() => loadCards({ external: [broken] }), /机制卡读不动/);
});

test("an external card can carry an executor module", async () => {
  const dir = tmpDir("deed-executor-");
  fs.writeFileSync(path.join(dir, "runner.mjs"), "export const decide = ({ input }) => ({ ok: true, input });\n");
  const card = { id: "x", source: dir, executor: { module: "runner.mjs", export: "decide" } };
  assert.deepEqual(await executeMechanism({ card, doc: null, input: { n: 1 } }), { ok: true, input: { n: 1 } });
  assert.equal(typeof (await loadExecutor(card)), "function");
});

test("the executor refuses a missing module, a wrong export, and a path outside the card", async () => {
  const dir = tmpDir("deed-executor-");
  fs.writeFileSync(path.join(dir, "runner.mjs"), "export const other = () => 1;\n");
  await assert.rejects(() => loadExecutor({ id: "a", source: dir, executor: { module: "missing.mjs" } }), /读不动/);
  await assert.rejects(() => loadExecutor({ id: "b", source: dir, executor: { module: "runner.mjs", export: "decide" } }), /没有导出/);
  await assert.rejects(() => loadExecutor({ id: "c", source: dir, executor: { module: "../runner.mjs" } }), /机制目录内/);
});

test("the host dispatches event hits to the card's executor", async () => {
  const dir = tmpDir("deed-executor-");
  fs.writeFileSync(path.join(dir, "runner.mjs"), "export const decide = ({ events }) => ({ count: events.length });\n");
  const card = { id: "x", source: dir, trigger: ["task.done"], execution: "x", executor: { module: "runner.mjs", export: "decide" } };
  const hit = await dispatchExecutors({ doc: null, events: [{ k: "task.done" }, { k: "sign" }], cards: [card], enabled: new Set(["x"]) });
  assert.deepEqual(hit, [{ id: "x", result: { count: 2 } }]);
  const off = await dispatchExecutors({ doc: null, events: [{ k: "task.done" }], cards: [card], enabled: new Set() });
  assert.deepEqual(off, []);
});

test("a missing executor or a throwing one is reported, not thrown", async () => {
  const dir = tmpDir("deed-executor-");
  fs.writeFileSync(path.join(dir, "runner.mjs"), "export const decide = () => { throw new Error('boom'); };\n");
  const cards = [
    { id: "x", source: dir, trigger: ["task.done"] },
    { id: "y", source: dir, trigger: ["task.done"], executor: { module: "runner.mjs" } },
  ];
  const rows = await dispatchExecutors({ doc: null, events: [{ k: "task.done" }], cards, enabled: new Set(["x", "y"]) });
  assert.deepEqual(rows[0], { id: "x", skipped: "no-executor" });
  assert.deepEqual(rows[1], { id: "y", error: "boom" });
});

test("the ports contract is required, and delivery measures through it", () => {
  assert.throws(() => assertPorts({}), /能力端口不齐/);
  const ports = portsFor(import.meta.dirname + "/..");
  assert.equal(typeof ports.git.diffStat, "function");
  assert.match(ports.clock.now(), /^\d{4}-\d{2}-\d{2}T/u);
  const fake = {
    ...ports,
    git: { ...ports.git, diffStat: () => ({ paths: ["a.txt"], adds: 1, dels: 2 }) },
  };
  assert.deepEqual(deliveryRange({ task: { checkpoints: [{ from: "old" }] }, nowSha: "now", ports: fake }), {
    paths: ["a.txt"],
    adds: 1,
    dels: 2,
  });
  // 旧的检查点里还带着 .deed：账本是 deed 自己写的行，宿主钩子每轮都往里记一笔，
  // 量范围时把它剔掉，否则领取的范围一核对就红（量错了对象）。
  const withOwn = { ...fake, git: { ...fake.git, diffStat: () => ({ paths: [".deed/ledger/S01.jsonl", ".deed\\map.md", "a.txt"], adds: 3, dels: 0 }) } };
  assert.deepEqual(
    deliveryRange({ task: { checkpoints: [{ from: "old" }] }, nowSha: "now", ports: withOwn }).paths,
    ["a.txt"],
    ".deed 里的行不算任何一条活动的",
  );
});

test("audit checks trigger kinds, fallback verbs, and evidence files", () => {
  const card = {
    id: "x", version: 1, tier: "flow", default: "on", intent: "x",
    requires: [], trigger: ["no.such.event"], reads: ["doc"], decides: ["x"],
    writes: ["review.log"], reacts: ["x"], gate: "x",
    fallback: "deed nope", evidence: ["test/missing.test.mjs"], cost: "x",
  };
  const one = auditCard(card, {
    kinds: ["review.log"],
    verbs: ["review"],
    exists: () => false,
  });
  assert.equal(one.ok, false);
  assert.ok(one.bad.some((line) => line.includes("no.such.event")));
  assert.ok(one.bad.some((line) => line.includes("nope")));
  assert.ok(one.bad.some((line) => line.includes("missing.test.mjs")));
});

test("the mechanism graph carries its nodes, edges, and assembly order", () => {
  const graph = graphOf();
  assert.equal(graph.nodes.length, MECHANISMS.length);
  assert.deepEqual(graph.missing, []);
  assert.deepEqual(graph.problems, []);
  assert.ok(graph.edges.some((one) => one.from === "session" && one.to === "plan"));
  assert.ok(graph.order.indexOf("session") < graph.order.indexOf("plan"));
  assert.ok(graph.order.indexOf("plan") < graph.order.indexOf("delivery"));
  assert.equal(graph.nodes.find((one) => one.id === "prompt").executor, true);
  assert.equal(graph.nodes.find((one) => one.id === "delivery").executor, true);
  assert.equal(graph.nodes.find((one) => one.id === "panel").entry, "board/serve.mjs");
});

test("events wake only the mechanisms that listen for them", () => {
  assert.deepEqual(mechanismsFor([{ k: "task.done" }]).map((one) => one.id), ["delivery", "review"]);
  assert.deepEqual(mechanismsFor([{ k: "sign" }]).map((one) => one.id).sort(), ["archive", "prompt", "sign"]);
  assert.deepEqual(mechanismsFor([{ k: "focus" }]).map((one) => one.id), ["session"]);
});

test("the interrupt prompt fills the current zone and leaves the decision open", () => {
  const one = promptFor("interrupt", { zone: "execute" });
  assert.match(one.text, /执行域/);
  assert.doesNotMatch(one.text, /\{zone\}/);
  assert.equal(promptFor("missing"), null);
  assert.deepEqual(promptsForEvent("user/message", { zone: "discuss" }), []);
});

test("disabling a mechanism names every mechanism that would lose its dependency", () => {
  assert.deepEqual(disableImpact("review"), ["adapter"]);
  assert.ok(disableImpact("session").includes("plan"));
  assert.ok(disableImpact("delivery").includes("review"));
  assert.deepEqual(disableImpact("prompt"), []);
});

test("the host assembles enabled mechanisms in dependency order", () => {
  const one = resolve();
  assert.equal(one.ok, true, JSON.stringify(one.problems));
  assert.ok(one.order.indexOf("session") < one.order.indexOf("plan"));
  assert.ok(one.order.indexOf("plan") < one.order.indexOf("delivery"));
  assert.ok(one.order.indexOf("delivery") < one.order.indexOf("review"));
  assert.ok(one.order.indexOf("session") < one.order.indexOf("sign"));
});

test("the host refuses two mechanisms that own the same question or node", () => {
  const cards = [
    { id: "a", version: 1, tier: "optional", default: "on", intent: "a", requires: [], owns: { question: "same", nodes: ["node"], prompts: [], commands: [] }, trigger: ["turn"], reads: [], decides: [], writes: [], reacts: [], gate: "x", fallback: "deed state", evidence: [], cost: "x" },
    { id: "b", version: 1, tier: "optional", default: "on", intent: "b", requires: [], owns: { question: "same", nodes: [], prompts: [], commands: [] }, trigger: ["turn"], reads: [], decides: [], writes: [], reacts: [], gate: "x", fallback: "deed state", evidence: [], cost: "x" },
  ];
  const one = resolve({ cards });
  assert.equal(one.ok, false);
  assert.equal(one.problems[0].kind, "conflict");
  assert.match(one.problems[0].detail, /问题域 same/);
});

test("the host reports a disabled dependency and what it takes with it", () => {
  const enabled = new Set([...defaultEnabled()].filter((id) => id !== "plan"));
  const one = resolve({ enabled });
  assert.equal(one.ok, false);
  const missing = one.problems.find((problem) => problem.kind === "missing" && problem.detail.includes("plan"));
  assert.ok(missing);
  assert.ok(missing.impact.includes("delivery"));
});
