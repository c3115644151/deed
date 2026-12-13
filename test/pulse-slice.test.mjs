// pulse-port：脉冲仪表那一页接上了真实账本。这里验的是接线，不是样式：
// 页面壳只引用 board/pulse/ 下的静态件；数据只有 data.js 一处（模型从重放来）；
// 签收走 /gate；坏账本与没有账本都各有话说。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fold } from "../core/fold.mjs";
import { gatesOf } from "../core/policy/gates.mjs";
import { nextAction } from "../core/policy/step.mjs";
import { projectId } from "../lib/projects.mjs";
import { readEvents } from "../lib/store.mjs";
import { modelOf } from "../board/pulse/model.mjs";
import { start } from "../board/serve.mjs";
import { workspace } from "./support/lib.mjs";
import { addTask, boot, deed, deliverTask, freshPlan, readPlan, writePlan } from "./support/cli.mjs";

const here = path.join(import.meta.dirname, "..", "board", "pulse");
const read = (name) => fs.readFileSync(path.join(here, name), "utf8");

const get = (port, pathname) =>
  new Promise((resolve, reject) => {
    const req = http.get({ host: "127.0.0.1", port, path: pathname, agent: false }, (res) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString("utf8") }));
    });
    req.on("error", reject);
  });

const post = (port, pathname, body) =>
  new Promise((resolve, reject) => {
    const data = Buffer.from(JSON.stringify(body), "utf8");
    const req = http.request(
      { host: "127.0.0.1", port, path: pathname, method: "POST", agent: false,
        headers: { "content-type": "application/json", "content-length": data.length } },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString("utf8") }));
      },
    );
    req.on("error", reject);
    req.end(data);
  });

const serving = async (root) => {
  const server = start(root, 0, null, { exit: false });
  await new Promise((resolve) => server.once("listening", resolve));
  return { server, port: server.address().port };
};
const close = (server) => new Promise((resolve) => server.close(resolve));

// 十一节各留一条没做完的活：段挡着签收（十一条），段外那批散活再合一条——十二条。
const elevenOpenSegments = (root) => {
  freshPlan(root);
  let lines = readPlan(root).replace(/\s+$/u, "").split("\n");
  const placeholder = lines.findIndex((one) => /^## （/u.test(one));
  if (placeholder >= 0) lines = lines.slice(0, placeholder);
  while (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  for (let i = 1; i <= 11; i += 1) {
    lines.push("", "## 段", "- ? 第 " + i + " 节的活", "  标准：看：第 " + i + " 节有交付（命令退出 0）");
  }
  writePlan(root, lines.join("\n") + "\n");
  const out = deed(root, "submit");
  assert.equal(out.status, 0, out.stderr);
};

test("the page is the prototype's own shell, served from board/pulse and not from prototypes/", () => {
  const html = read("index.html");
  const app = read("app.js");
  const css = read("style.css");
  assert.match(html, /__BASE__style\.css/);
  assert.match(html, /__BASE__data\.js/);
  assert.match(html, /__BASE__app\.js/);
  assert.match(html, /pulse-theme/);
  assert.match(html, /"ice", "night"/);
  assert.doesNotMatch(html + app + css, /prototypes\//, "运行时一个字节也不读 prototypes/");
  assert.match(app, /window\.DEED/);
  assert.match(app, /fetch\(SITE \+ "gate"/, "签收走面板那道闸");
  assert.doesNotMatch(app, /p\.demoEvents|本地演示|演示 · /, "页面不再自己写一份演示账本");
  assert.match(css, /prefers-reduced-motion/);
});

test("data.js is the real replay: project, dossiers, segments, claims and the gate all come from the ledger", async () => {
  const root = workspace("pulse-port");
  const done = boot(root, "把这一页接到真实账本上");
  assert.equal(done.status, 0, done.stderr);
  elevenOpenSegments(root);
  const doc = fold(readEvents(root));
  const id = projectId(root);
  // 这一页会把登记表里别的项目一起带出来（跨项目总览）。用例读的是自己造的那一份，
  // 不是这台机器上真实的入口名单——否则换个开发者，光凭他自己登记了什么就红了。
  const home = workspace("pulse-port-home", { git: false });
  const prevHome = process.env.DEED_HUB_HOME;
  process.env.DEED_HUB_HOME = home;
  const { server, port } = await serving(root);
  try {
    const res = await get(port, "/pulse/data.js");
    assert.equal(res.status, 200);
    assert.match(res.headers["content-type"], /javascript/);
    const body = res.body.replace(/^window\.DEED = /u, "").replace(/;\s*$/u, "");
    const model = JSON.parse(body);
    assert.equal(model.projects.length, 1);
    assert.equal(model.projects[0].id, id);
    assert.equal(model.projects[0].partial, false);
    const dossier = model.projects[0].dossiers.at(-1);
    assert.equal(dossier.id, doc.sessions.at(-1).id);
    assert.equal(dossier.segments.length, doc.sessions.at(-1).segments.length);
    const gate = gatesOf(doc, doc.config).sign;
    assert.equal(dossier.gate.blockers.length, gate.blockers.length, "闸的缺口原样交出去，页面不再自己数一遍");
    assert.equal(dossier.gate.blockers.length, 12);
    assert.equal(dossier.next.text, nextAction(doc, doc.config).text, "下一步就是 core 算出来的那一句");
    // 账本表要能指回文件与行号；一条都指不到，说明这一层的取数错了。
    assert.ok(model.projects[0].events.length > 0);
    assert.ok(model.projects[0].events.every((one) => one.n !== null && one.file), "每条事件都带着文件与行号");
    assert.equal(model.projects[0].ledger.replayed, model.projects[0].events.length);
    // 页面壳由同一条路给出，静态件也在同一条路上。
    const page = await get(port, "/pulse");
    assert.equal(page.status, 200);
    assert.match(page.body, /\/pulse\/app\.js/);
    const js = await get(port, "/pulse/app.js");
    assert.equal(js.status, 200);
    assert.match(js.headers["content-type"], /javascript/);
    const style = await get(port, "/pulse/style.css");
    assert.equal(style.status, 200);
    assert.match(style.headers["content-type"], /text\/css/);
  } finally {
    await close(server);
    if (prevHome === undefined) delete process.env.DEED_HUB_HOME;
    else process.env.DEED_HUB_HOME = prevHome;
  }
});

test("signing writes the ledger through /gate, and a blocked sign writes nothing", async () => {
  const root = workspace("pulse-port-sign");
  const done = boot(root, "签收这一次必须真的写进账本");
  assert.equal(done.status, 0, done.stderr);
  const plan = freshPlan(root);
  assert.equal(plan.status, 0, plan.stderr);
  let lines = readPlan(root).replace(/\s+$/u, "").split("\n");
  const cut = lines.findIndex((one) => /^## （/u.test(one));
  if (cut >= 0) lines = lines.slice(0, cut);
  while (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  lines.push("", "- ? 交完就够了", "  标准：看：跑得动（命令退出 0）");
  writePlan(root, lines.join("\n") + "\n");
  assert.equal(deed(root, "submit").status, 0);
  const id = fold(readEvents(root)).sessions.at(-1).tasks.at(-1).id;
  fs.writeFileSync(path.join(root, "proof.txt"), "ok");
  const boxed = readPlan(root).split("\n").map((line) => (line.startsWith("- [ ] " + id) ? line.replace("- [ ]", "- [x]") : line));
  const at = boxed.findIndex((line) => line.startsWith("- [x] " + id));
  boxed.splice(at + 1, 0, "  交付：跑过了");
  writePlan(root, boxed.join("\n"));
  assert.equal(deed(root, "submit").status, 0);
  const gate = gatesOf(fold(readEvents(root)), null).sign;
  assert.equal(gate.open, true, "活都有着落：闸开着");

  const { server, port } = await serving(root);
  try {
    const before = readEvents(root).length;
    const signed = await post(port, "/gate", { action: "sign", words: "这一页的签收是真的" });
    assert.equal(signed.status, 200, signed.body);
    const rows = readEvents(root).slice(before);
    const signRows = rows.filter((one) => one.k === "sign");
    assert.equal(signRows.length, 1, "签收只落一行 sign");
    assert.equal(signRows[0].by, "user");
    assert.equal(signRows[0].via, "panel");
    assert.equal(signRows[0].words, "这一页的签收是真的");
    const after = JSON.parse((await get(port, "/pulse/data.js")).body.replace(/^window\.DEED = /u, "").replace(/;\s*$/u, ""));
    assert.equal(after.projects[0].dossiers[0].sign.words, "这一页的签收是真的", "页面读的是账本里那一句");
  } finally {
    await close(server);
  }

  const blocked = workspace("pulse-port-blocked");
  assert.equal(boot(blocked, "挡着的时候按不动").status, 0);
  elevenOpenSegments(blocked);
  const second = await serving(blocked);
  try {
    const count = readEvents(blocked).length;
    const refused = await post(second.port, "/gate", { action: "sign", words: "硬签" });
    assert.equal(refused.status, 400);
    assert.match(JSON.parse(refused.body).why, /尚未关闭/);
    assert.equal(readEvents(blocked).length, count, "被挡下的签收不写账本");
  } finally {
    await close(second.server);
  }
});

test("a broken ledger is answered with the line that would not read, not with a 500", async () => {
  const root = workspace("pulse-port-broken");
  assert.equal(boot(root, "账本坏掉时这一页还在").status, 0);
  const dir = path.join(root, ".deed", "ledger", "global");
  const file = fs.readdirSync(dir).find((one) => one.endsWith(".jsonl"));
  fs.appendFileSync(path.join(dir, file), '{"v":1,"at":"2026-12-10T02:01:00.000Z","k":"this.kind.does.not.exist"\n');
  const { server, port } = await serving(root);
  try {
    const page = await get(port, "/pulse");
    assert.equal(page.status, 200);
    const model = JSON.parse((await get(port, "/pulse/data.js")).body.replace(/^window\.DEED = /u, "").replace(/;\s*$/u, ""));
    assert.equal(model.projects[0].state, "broken");
    const bad = model.projects[0].ledger.bad[0];
    assert.ok(bad, "坏行要出现在账本的坏行表里");
    assert.match(bad.file, /^ledger\/global\//u);
    assert.ok(bad.n >= 1);
    assert.match(bad.fix, /deed check --ledger/);
  } finally {
    await close(server);
  }
});

test("a workspace with no .deed says so instead of pretending a project", async () => {
  const root = workspace("pulse-port-empty", { git: false });
  const { server, port } = await serving(root);
  try {
    const model = JSON.parse((await get(port, "/pulse/data.js")).body.replace(/^window\.DEED = /u, "").replace(/;\s*$/u, ""));
    assert.deepEqual(model.projects, [], "没有账本就没有项目");
    assert.equal(model.detached.path, path.resolve(root));
    assert.match(model.detached.cmd, /deed init/);
    const page = await get(port, "/pulse");
    assert.equal(page.status, 200);
    assert.doesNotMatch(page.body, /签收可行/);
  } finally {
    await close(server);
  }
});

test("registered projects that this panel cannot replay are listed with their real state", async () => {
  const home = workspace("pulse-port-hub", { git: false });
  const root = workspace("pulse-port-self");
  assert.equal(boot(root, "只读自己的账本").status, 0);
  const gone = path.join(home, "gone-project");
  const registry = {
    port: 0,
    runtime: null,
    projects: [
      { id: "gone-0000", root: gone, name: "gone" },
      { id: projectId(root), root, name: "self" },
    ],
  };
  fs.writeFileSync(path.join(home, "hub.json"), JSON.stringify(registry) + "\n");
  const prev = process.env.DEED_HUB_HOME;
  process.env.DEED_HUB_HOME = home;
  try {
    const model = modelOf(root);
    const other = model.projects.find((one) => one.id === "gone-0000");
    assert.ok(other, "登记表里的项目要出现");
    assert.equal(other.state, "missing");
    assert.equal(other.partial, true, "这一页没有它的账本，就不假装有");
    assert.match(other.missing.fixes[0].cmd, /deed projects add/);
  } finally {
    if (prev === undefined) delete process.env.DEED_HUB_HOME;
    else process.env.DEED_HUB_HOME = prev;
  }
});

// 没有整体计划是正常状态（DESIGN §20：旧账本 roadmap: null，旧行为照旧）：
// 这时计划段是空表。交给页面一个 null，它会把这一页当成坏账本、打不开。
test("a workspace without a roadmap opens: its phases are an empty list, not a hole", () => {
  const root = workspace("pulse-no-roadmap");
  assert.equal(boot(root, "没有整体计划也要打得开").status, 0);
  const model = modelOf(root);
  const project = model.projects[0];
  assert.equal(project.id, projectId(root));
  assert.deepEqual(project.phases, []);
  assert.equal(project.goal, null, "整体计划的目标句没有就是没有，不编一个");
  assert.equal(project.dossiers.length, 1, "这一期仍然读得到");
});

// 待签收的那一份不是「当前聚焦」的那一份：它的闸仍要按它自己算。
// 从前这里先问 gatesOf（只认当前那一期），再叠一句「不是当前这份就没有闸」，
// 于是签收屏印出「还不能签收：0 项未完成」——零项缺口却说不能按，人手里一个可验的点也没有。
test("every pending period carries its own sign gate, not the focused one's", () => {
  const root = workspace("pulse-own-gate");
  assert.equal(boot(root, "第一期的目标").status, 0);
  addTask(root, "一", '看："a"');
  assert.equal(deliverTask(root, "T1", "写了一").status, 0);
  assert.equal(deed(root, "open", "--goal", "第二期的目标").status, 0);
  addTask(root, "二", '看："b"');
  assert.equal(deliverTask(root, "T2", "写了二").status, 0);
  const dossiers = modelOf(root).projects[0].dossiers;
  assert.equal(dossiers.length, 2);
  for (const d of dossiers) {
    assert.equal(d.gate.open, true, d.id + " 自己那一格开着：没有缺口就不该说按不动");
    assert.equal(d.gate.blockers.length, 0);
  }
});

// 空账本不是「都结了」：模型里没有段，也就没有可签收的一期。看的是 data.js，
// 不是页面 markup——页面字节只来自账本。
test("an empty ledger is not a green light", async () => {
  const root = workspace("pulse-port-blank");
  assert.equal(deed(root, "init").status, 0);
  const { server, port } = await serving(root);
  try {
    const model = JSON.parse((await get(port, "/pulse/data.js")).body.replace(/^window\.DEED = /u, "").replace(/;\s*$/u, ""));
    assert.equal(model.projects[0].stateNote, "还没有在推进的一期");
    assert.deepEqual(model.projects[0].dossiers, [], "空账本没有段：没有可签收的一期");
    assert.equal(model.projects[0].state, "idle", "空账本不是已经结项");
    const page = await get(port, "/pulse");
    assert.equal(page.status, 200);
  } finally {
    await close(server);
  }
});
