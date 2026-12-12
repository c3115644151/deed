import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { workspace } from "./support/lib.mjs";
import { deed, addTask } from "./support/cli.mjs";

const host = (services) => {
  const handlers = new Map();
  const ctx = {
    on(name, fn) { handlers.set(name, fn); },
    effect(fn) { fn(); return () => {}; },
    get(name) { return services[name]; },
  };
  return { ctx, handlers };
};

const sessionOf = (root) => ({ id: "s-" + path.basename(root), header: { cwd: root, id: "s-" + path.basename(root) } });
const waitFor = async (probe, ms = 3000) => {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (probe()) return true;
    await new Promise((one) => setTimeout(one, 40));
  }
  return false;
};

test("the adapter starts a worker from a task packet", async () => {
  const cwd = workspace("adapter-worker");
  assert.equal(deed(cwd, "init").status, 0);
  assert.equal(deed(cwd, "open", "--goal", "一份档案").status, 0);
  assert.equal(addTask(cwd, "写 a", '看："a 在"').status, 0);
  const queued = deed(cwd, "delegate", "--task", "T1", "--worker", "W1", "--spawn");
  assert.equal(queued.status, 0, queued.stderr);
  assert.match(queued.stdout, /已交给适配器 · S01 · S01.1 · W1/u);

  const started = [];
  const services = {
    agents: { get: () => ({ session: sessionOf(cwd) }) },
    subagents: {
      startContinuable: async (args) => {
        started.push(args);
        return { childId: "worker-1", result: Promise.resolve({ stopReason: "done" }) };
      },
    },
  };
  const { ctx, handlers } = host(services);
  const mod = await import("../adapters/dsh/index.js");
  mod.apply(ctx, {});
  handlers.get("session/event")(sessionOf(cwd), { type: "turn/start" });
  assert.ok(await waitFor(() => started.length === 1), "起了一个 worker");
  assert.ok(await waitFor(() => fs.readdirSync(path.join(cwd, ".deed", "tmp", "delegate")).some((name) => name.endsWith(".json.started"))), "请求已消费");
  assert.equal(started[0].label, "worker-S01-S01.1-W1");
  assert.match(started[0].request.prompt[0].text, /档案 · S01/u);
  assert.match(started[0].request.prompt[0].text, /deed claim T1/u);
});