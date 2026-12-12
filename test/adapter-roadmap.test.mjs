import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { workspace } from "./support/lib.mjs";
import { deed } from "./support/cli.mjs";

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
const said = (session) => ({ type: "user/message", data: { source: { kind: "user" }, id: "m1", content: [{ type: "text", text: "开始" }] } });

const run = async (root, payload) => {
  const { ctx, handlers } = host({});
  const mod = await import("../adapters/dsh/index.js");
  mod.apply(ctx, {});
  handlers.get("session/event")(sessionOf(root), { type: "turn/start" });
  handlers.get("session/event")(sessionOf(root), said(sessionOf(root)));
  return handlers.get("agent/pre-step")({ agent: { session: sessionOf(root) }, step: 1 }, async () => ({ messages: [] }));
};

test("the hook brings the roadmap in at a phase boundary, and only there", async () => {
  const cwd = workspace("adapter-roadmap");
  assert.equal(deed(cwd, "init").status, 0);
  assert.equal(deed(cwd, "roadmap", "--goal", "把项目做成").status, 0);
  assert.equal(deed(cwd, "phase", "add", "P1", "--title", "第一段").status, 0);

  const boundary = await run(cwd, null);
  const text = boundary.messages?.at(-1)?.content?.[0]?.text ?? "";
  assert.match(text, /整体计划「把项目做成」/u);
  assert.match(text, /deed open --phase P1/u);
  assert.match(text, /计划段是容器/u);

  assert.equal(deed(cwd, "open", "--phase", "P1", "--goal", "这一期先做").status, 0);
  const normal = await run(cwd, null);
  const again = normal.messages?.at(-1)?.content?.[0]?.text ?? "";
  assert.doesNotMatch(again, /整体计划「把项目做成」/u, "期内不重复念 roadmap");
});
