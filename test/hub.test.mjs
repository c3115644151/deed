import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { workspace } from "./support/lib.mjs";
import { deed, deedEnv, addTask } from "./support/cli.mjs";
import { start } from "../board/hub.mjs";
import { registerProject } from "../lib/projects.mjs";

test("one hub serves several workspaces by project id", async () => {
  const old = process.env.DEED_HUB_HOME;
  const home = workspace("hub-registry");
  process.env.DEED_HUB_HOME = path.join(home, "user");
  const a = workspace("hub-project-a");
  const b = workspace("hub-project-b");
  try {
    for (const cwd of [a, b]) {
      assert.equal(deed(cwd, "init").status, 0);
      assert.equal(deed(cwd, "open", "--goal", "项目目标").status, 0);
    }
    assert.equal(addTask(a, "写 a", '看："a 在"').status, 0);
    const one = registerProject(a);
    const two = registerProject(b);
    const server = start(0, null, { exit: false });
    await new Promise((resolve) => server.once("listening", resolve));
    const port = server.address().port;
    try {
      const hub = await (await fetch("http://127.0.0.1:" + port + "/")).text();
      assert.match(hub, new RegExp(one.id, "u"));
      assert.match(hub, new RegExp(two.id, "u"));
      const list = await (await fetch("http://127.0.0.1:" + port + "/projects")).json();
      assert.deepEqual(list.projects.map((row) => row.id).sort(), [one.id, two.id].sort());
      const state = await (await fetch("http://127.0.0.1:" + port + "/p/" + one.id + "/state")).json();
      assert.equal(state.session.id, "S01");
      const page = await fetch("http://127.0.0.1:" + port + "/p/" + one.id + "/");
      assert.equal(page.status, 200);
      const shell = await page.text();
      assert.match(shell, /DEED · PULSE INSTRUMENT/u, "项目页也是那一张仪表，不另画一张");
      assert.ok(
        shell.includes('href="/p/' + one.id + '/pulse/style.css"'),
        "静态件的地址带这个项目自己的前缀：hub 里不能去根的 /pulse/ 找样式表",
      );
      assert.equal(
        (await fetch("http://127.0.0.1:" + port + "/p/" + one.id + "/pulse/style.css")).status,
        200,
        "样式表在 hub 里也真的拿得到",
      );
      const data = await (await fetch("http://127.0.0.1:" + port + "/p/" + one.id + "/pulse/data.js")).text();
      assert.match(data, /S01/u, "内容从 data.js 读，不再在服务端拼进 HTML");
      assert.equal((await fetch("http://127.0.0.1:" + port + "/p/nope/state")).status, 404);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
    const cli = deedEnv({ DEED_HUB_HOME: process.env.DEED_HUB_HOME }, a, "projects", "--json");
    assert.equal(cli.status, 0, cli.stderr);
    assert.match(cli.stdout, new RegExp(one.id, "u"));
    assert.match(cli.stdout, new RegExp(two.id, "u"));
  } finally {
    if (old === undefined) delete process.env.DEED_HUB_HOME;
    else process.env.DEED_HUB_HOME = old;
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test("deed hub starts one process and can be stopped", async () => {
  const old = process.env.DEED_HUB_HOME;
  const home = workspace("hub-cli-home");
  process.env.DEED_HUB_HOME = path.join(home, "user");
  const cwd = workspace("hub-cli-project");
  const port = await new Promise((resolve) => {
    const probe = net.createServer();
    probe.listen(0, "127.0.0.1", () => {
      const one = probe.address().port;
      probe.close(() => resolve(one));
    });
  });
  try {
    assert.equal(deed(cwd, "init").status, 0);
    const started = deedEnv({ DEED_HUB_HOME: process.env.DEED_HUB_HOME }, cwd, "hub", "--port", String(port), "--json");
    assert.equal(started.status, 0, started.stderr);
    const one = JSON.parse(started.stdout);
    assert.equal(one.port, port);
    assert.equal((await fetch(one.url + "/projects")).status, 200);
    const stopped = deedEnv({ DEED_HUB_HOME: process.env.DEED_HUB_HOME }, cwd, "hub", "--stop");
    assert.equal(stopped.status, 0, stopped.stderr);
    assert.match(stopped.stdout, /hub 已停/u);
  } finally {
    if (old === undefined) delete process.env.DEED_HUB_HOME;
    else process.env.DEED_HUB_HOME = old;
    fs.rmSync(home, { recursive: true, force: true });
  }
});
