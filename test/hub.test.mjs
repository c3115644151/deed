import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { workspace } from "./support/lib.mjs";
import { deed, deedEnv, addTask } from "./support/cli.mjs";
import { start } from "../board/hub.mjs";
import { readHub, registerProject, setHubPort } from "../lib/projects.mjs";
import { renderHub } from "../board/render/hub.mjs";

// 等签收的项目：入口这一步就该落到「全部档案」——总览里再找一遍档案、档案页里再找一遍签收，
// 人还没按到按钮就已经放弃了（这一条来自「面板都是关掉的 / 无法签收」那两次现场）。
test("an awaiting project links straight to its shelf", () => {
  const awaiting = renderHub([{ id: "p-one", root: "C:/x", name: "甲", status: "awaiting", phase: "accept", segments: 1, done: 2, tasks: 2 }]);
  assert.match(awaiting, /#\/p\/p-one\/dossiers/u, "链接指向这一屏");
  assert.match(awaiting, /去签收/u, "话说的是去做什么");
  const active = renderHub([{ id: "p-two", root: "C:/y", name: "乙", status: "active", phase: "execute", segments: 1, done: 0, tasks: 1 }]);
  assert.doesNotMatch(active, /dossiers/u, "不等着签的项目还是进总览");
});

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

// 入口号与某个项目的预览号撞在同一个数上时，入口让开一格并说出来：
// 两个号混在一个数上，读屏的人分不清哪句话说的是哪一层（自跑时 hub.json 记着 7317、
// 而这个工作区的 board.port 也是 7317，两处各说各的）。
test("the entry never shares a number with a project's preview port", async () => {
  const old = process.env.DEED_HUB_HOME;
  const home = workspace("hub-port-clash-home");
  process.env.DEED_HUB_HOME = path.join(home, "user");
  const cwd = workspace("hub-port-clash");
  const preview = await new Promise((resolve) => {
    const probe = net.createServer();
    probe.listen(0, "127.0.0.1", () => { const one = probe.address().port; probe.close(() => resolve(one)); });
  });
  try {
    assert.equal(deed(cwd, "init", "--port", String(preview)).status, 0);
    registerProject(cwd);
    setHubPort(preview);
    const said = deedEnv({ DEED_HUB_HOME: process.env.DEED_HUB_HOME, DEED_HUB_PORT: "" }, cwd, "panel");
    assert.equal(said.status, 0, said.stderr);
    assert.match(said.stdout, new RegExp(String(preview) + " 是某个项目的预览号", "u"), "让开的时候要说清为什么");
    const here = /入口 · http:\/\/127\.0\.0\.1:(\d+)\//u.exec(said.stdout);
    assert.ok(here, said.stdout);
    assert.notEqual(Number(here[1]), preview, "入口不能站在别人的预览号上");
    assert.match(readHub().port !== preview ? "moved" : "", /moved/u, "名单跟着换号");
    assert.equal(deedEnv({ DEED_HUB_HOME: process.env.DEED_HUB_HOME }, cwd, "panel", "--stop").status, 0);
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

// 两条入口不再各说一遍怎么开始：不带开关的 deed hub 只指路，登记与探活归 deed panel。
test("a bare deed hub points at the entry instead of starting a second one", () => {
  const old = process.env.DEED_HUB_HOME;
  const home = workspace("hub-bare-home");
  process.env.DEED_HUB_HOME = path.join(home, "user");
  const cwd = workspace("hub-bare-project");
  try {
    assert.equal(deed(cwd, "init").status, 0);
    const bare = deedEnv({ DEED_HUB_HOME: process.env.DEED_HUB_HOME }, cwd, "hub");
    assert.equal(bare.status, 0, bare.stderr);
    assert.match(bare.stdout, /入口是 deed panel/u);
    assert.match(bare.stdout, /--serve/u, "进程面留在 hub 这里");
    assert.doesNotMatch(bare.stdout, /http:\/\/127\.0\.0\.1:\d+/u, "不另起一个入口");
  } finally {
    if (old === undefined) delete process.env.DEED_HUB_HOME;
    else process.env.DEED_HUB_HOME = old;
    fs.rmSync(home, { recursive: true, force: true });
  }
});
