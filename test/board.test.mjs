// board.test：服务那一层。上一版整页渲染器删掉之后，这里只剩服务本身——
// 只读与带路、SSE、坏账怎么说话、签收闸、身份与让位；页面怎么画不在这一份测试里。
import { gatesOf } from "../core/policy/gates.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fold } from "../core/fold.mjs";
import { append } from "../lib/store.mjs";
import { when } from "../board/render/parts.mjs";
import { shouldRetire, start } from "../board/serve.mjs";
import { applyGate } from "../board/gates.mjs";
import { recheck } from "../board/gate/shared.mjs";
import { buildNow } from "../lib/panel.mjs";
import { workspace } from "./support/lib.mjs";
import { addTask, answer, deed, deliverTask, planFile, globalDir, boot } from "./support/cli.mjs";
import { launchSync } from "../lib/proc.mjs";
import { readEvents } from "../lib/store.mjs";

const config = { review: { required: ["core/**"], exempt: ["docs/**"] }, board: { port: 0 } };
const T = (n) => new Date(Date.UTC(2026, 10, 22, 10, n)).toISOString();
const events = [
  { v: 1, at: T(1), k: "turn", s: null, who: "user", said: "先做重放和条款" },
  { v: 1, at: T(2), k: "task.add", s: null, id: "T1", title: "重放", criteria: "同账本同文档", files: ["docs/x.md"] },
  { v: 1, at: T(3), k: "task.done", s: null, id: "T1", evidence: "node --test 16/16", by: "agent" },
  { v: 1, at: T(4), k: "judge.pass", s: null, segment: "S01.1", by: "user" },
  { v: 1, at: T(5), k: "task.add", s: null, id: "T2", title: "服务", criteria: "SSE", files: ["core/serve.mjs"] },
  { v: 1, at: T(6), k: "task.done", s: null, id: "T2", evidence: "curl 200", by: "agent" },
];

// The threshold is folded out of the ledger, so a serving fixture states it
// the same way a real workspace does: as config.change events.
const configEvents = [
  { v: 1, at: T(0), k: "config.change", s: null, key: "review", from: null, to: config.review, why: "init 收下的设置", by: "user" },
  { v: 1, at: T(0), k: "config.change", s: null, key: "board", from: null, to: config.board, why: "init 收下的设置", by: "user" },
];

const ledger = events.length;

// agent:false 每问一条就新开一条连接：Node >= 19 的默认 agent 开着 keep-alive，
// 会复用到已被服务端 keepAliveTimeout（5 秒）关掉的空闲连接上——用例里两批 HTTP 之间
// 隔着几秒的 spawnSync，复用那条旧连接只会读到 ECONNRESET，而不是这一页的答案。
const get = (port, pathname) =>
  new Promise((resolve, reject) => {
    const req = http.get({ host: "127.0.0.1", port, path: pathname, agent: false }, (res) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString("utf8") }));
    });
    req.on("error", reject);
  });

// 仪表的数据只有一个来源：/pulse/data.js 里的 window.DEED。要看页面上的闸，
// 就看重放出来的模型，不去猜页面 markup。
const model = async (port) => {
  const page = await get(port, "/pulse/data.js");
  assert.equal(page.status, 200);
  return JSON.parse(page.body.replace(/^window\.DEED = /u, "").replace(/;\s*$/u, ""));
};

test("serving is read-only and says so", async () => {
  const root = workspace("serve");
  // The workspace already tells its agents where the ledger is, so the panel
  // has nothing to add about the page's own identity.
  fs.writeFileSync(path.join(root, "AGENTS.md"), "看下一步：deed state\n");
  for (const event of configEvents) append(root, event);
  for (const event of events) append(root, event);
  const server = start(root, 0);
  await new Promise((resolve) => server.once("listening", resolve));
  const port = server.address().port;
  try {
    const landing = await get(port, "/");
    assert.equal(landing.status, 302, "根不自己画一页：它只把人带到仪表上");
    assert.equal(landing.headers.location, "pulse/", "带路是相对的，hub 的 /p/<id>/ 才能落到自己那一份");
    const page = await get(port, "/pulse/");
    assert.equal(page.status, 200);
    assert.match(page.headers["content-type"], /text\/html/);
    assert.match(page.body, /DEED · PULSE INSTRUMENT/);
    assert.doesNotMatch(page.body, /__BASE__/, "壳里的占位符要在出去之前换成地址");
    assert.match(page.body, /href="\/pulse\/style\.css"/);
    const state = JSON.parse((await get(port, "/state")).body);
    assert.equal(state.reading, "execute");
    assert.equal(state.events, ledger + configEvents.length, "报的是账本条数，不是轮次");
    assert.deepEqual(state.next.who, "user", "两条都有着落、段由活关着：下一步是签收");
    assert.equal(state.turns, 1);
    assert.equal(state.session.segment.id, "S01.2");
    assert.equal((await get(port, "/nope")).status, 404);
    const posted = await new Promise((resolve) => {
      const req = http.request({ host: "127.0.0.1", port, method: "POST", path: "/" }, (res) => resolve(res.statusCode));
      req.end();
    });
    assert.equal(posted, 405);
    const stream = await new Promise((resolve) => {
      http.get({ host: "127.0.0.1", port, path: "/events" }, (res) => {
        let text = "";
        res.on("data", (chunk) => {
          text += chunk;
          if (text.includes("\n\n")) {
            resolve({ status: res.statusCode, type: res.headers["content-type"], text });
            res.destroy();
          }
        });
      });
    });
    assert.equal(stream.status, 200);
    assert.match(stream.type, /text\/event-stream/);
    // The hello line is the only clock this stream reads, and it must speak the
    // zone the page speaks: one moment cannot read two ways on one screen.
    // hello 里的时刻和指纹一起走：`{"at":"11/27 05:27","build":"…"}`
    const said = JSON.parse(stream.text.split("\n").find((line) => line.startsWith("data: ")).slice(6)).at;
    const minutes = (text) => {
      const parts = text.match(/^(\d\d\/\d\d) (\d\d):(\d\d)$/);
      return Number(parts[2]) * 60 + Number(parts[3]);
    };
    const expected = when(new Date().toISOString(), new Intl.DateTimeFormat().resolvedOptions().timeZone);
    assert.equal(Math.abs(minutes(said) - minutes(expected)) <= 1, true, "流里的开场时刻 " + said + " 该和页面同一个钟：" + expected);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

// 面板闲着才自己退：有人开着页面（SSE 连着）时不能把他正看的页面收掉。
// 这两条用短 idle 跑——真等 30 分钟测不起。exit:false 让测试进程不被带走。
test("an open SSE connection keeps the panel from exiting as idle", async () => {
  const root = workspace("idle-stream");
  const prev = process.env.DEED_PANEL_IDLE_MIN;
  process.env.DEED_PANEL_IDLE_MIN = "0.002"; // 0.12 秒空闲线，检查间隔被压到 1 秒
  const server = start(root, 0, null, { exit: false });
  await new Promise((resolve) => server.once("listening", resolve));
  const port = server.address().port;
  let closedByUs = false;
  server.on("close", () => { closedByUs = true; });
  const stream = await new Promise((resolve) => {
    http.get({ host: "127.0.0.1", port, path: "/events" }, (res) => {
      res.once("data", () => resolve(res));
    });
  });
  try {
    // 等三个检查节拍走过（闲置线 0.12 秒、节拍 1 秒）：够它有机会误退，又不靠一次固定睡。
    await new Promise((r) => setTimeout(r, 3200));
    assert.equal(closedByUs, false, "SSE 还连着，面板不该按闲置收摊");
    assert.equal(server.listening, true);
  } finally {
    stream.destroy();
    if (prev === undefined) delete process.env.DEED_PANEL_IDLE_MIN;
    else process.env.DEED_PANEL_IDLE_MIN = prev;
    await new Promise((r) => { if (server.listening) server.close(r); else r(); });
  }
});

test("with no stream the panel closes on idle, and exit:false keeps the host alive", async () => {
  const root = workspace("idle-plain");
  const prev = process.env.DEED_PANEL_IDLE_MIN;
  process.env.DEED_PANEL_IDLE_MIN = "0.002";
  const server = start(root, 0, null, { exit: false });
  await new Promise((resolve) => server.once("listening", resolve));
  let closed = false;
  server.on("close", () => { closed = true; });
  try {
    await new Promise((r) => setTimeout(r, 2200));
    assert.equal(closed, true, "没人连着就该按闲置收摊");
    assert.equal(server.listening, false);
  } finally {
    if (prev === undefined) delete process.env.DEED_PANEL_IDLE_MIN;
    else process.env.DEED_PANEL_IDLE_MIN = prev;
    if (server.listening) await new Promise((resolve) => server.close(resolve));
  }
});

test("a new line in the ledger pushes an event to the open page", async () => {
  const root = workspace("sse");
  append(root, events[0]);
  const server = start(root, 0);
  await new Promise((resolve) => server.once("listening", resolve));
  const port = server.address().port;
  try {
    const chunks = [];
    const stream = await new Promise((resolve) => {
      http.get({ host: "127.0.0.1", port, path: "/events" }, (res) => resolve(res));
    });
    stream.on("data", (chunk) => chunks.push(chunk.toString("utf8")));
    assert.equal(stream.statusCode, 200);
    append(root, events[1]);
    const deadline = Date.now() + 3000;
    while (Date.now() < deadline && !chunks.join("").includes("event: change")) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert.match(chunks.join(""), /event: change/);
    // 流的另一半：开场那一句必须在，否则浏览器接到的是没有身份的一条流。
    assert.match(chunks.join(""), /^event: hello$/m);
    stream.destroy();
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("a broken ledger makes the panel say so instead of vanishing", async () => {
  const root = workspace("broken");
  // 一个真的初始化过的工作区：有 .deed/config.json，账本里却有一行读不动。
  fs.mkdirSync(path.join(root, ".deed"), { recursive: true });
  fs.writeFileSync(path.join(root, ".deed", "config.json"), JSON.stringify(config));
  append(root, events[0]);
  fs.appendFileSync(path.join(globalDir(root), new Date().toISOString().slice(0, 7) + ".jsonl"), "GARBAGE-LINE\n");
  const server = start(root, 0);
  await new Promise((resolve) => server.once("listening", resolve));
  const port = server.address().port;
  try {
    // 坏账不再靠一张 500 的错页说：仪表照发，坏在数据那一格原样交给页面，
    // 页面没有 JS 也至少看得见"读不动"和那一行。
    assert.equal((await get(port, "/")).status, 302);
    const page = await get(port, "/pulse/data.js");
    assert.equal(page.status, 200);
    assert.match(page.body, /账本读不动/u, "坏在数据那一格原样交给页面");
    assert.match(page.body, /GARBAGE-LINE/u, "哪一行读不动要指得出来");
    const state = await get(port, "/state");
    assert.equal(state.status, 500);
    assert.ok(JSON.parse(state.body).broken, "机器也要看出这是坏账，不是空账");
    const chunks = [];
    const stream = await new Promise((resolve) => {
      http.get({ host: "127.0.0.1", port, path: "/events" }, (res) => resolve(res));
    });
    stream.on("data", (chunk) => chunks.push(chunk.toString("utf8")));
    fs.appendFileSync(path.join(globalDir(root), new Date().toISOString().slice(0, 7) + ".jsonl"), "MORE-GARBAGE\n");
    const deadline = Date.now() + 3000;
    while (Date.now() < deadline && !chunks.join("").includes("event: broken")) await new Promise((resolve) => setTimeout(resolve, 50));
    assert.match(chunks.join(""), /event: broken/, "连着的页面要知道账坏了，而不是静静停在旧内容");
    stream.destroy();
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("a port somebody else already holds is named, not routed around", async () => {
  // 一个工作区只有一个面板：号被占着的时候不再换号（换号=同时两条页面）。
  // serve 该做的是把这件事说出来，然后退出——路由到别的号就是把"看哪一条"变成记忆问题。
  const other = http.createServer((req, res) => res.end("not deed"));
  await new Promise((resolve) => other.listen(0, "127.0.0.1", resolve));
  const taken = other.address().port;
  const root = workspace("port-taken");
  fs.mkdirSync(path.join(root, ".deed"), { recursive: true });
  let said = "";
  const errors = [];
  const quiet = (err) => errors.push(err);
  process.on("uncaughtException", quiet);
  const server = start(root, taken, (body) => {
    said = body;
  });
  await new Promise((resolve) => setTimeout(resolve, 400));
  process.off("uncaughtException", quiet);
  try {
    assert.match(said, /端口 \d+ 被占着，面板不再换号/, "占着就明说，不换号：" + said);
    assert.match(said, /\/__deed/, "同时给出确认它是谁的办法");
    server.close();
  } finally {
    await new Promise((resolve) => other.close(resolve));
  }
});

test("a panel stands down when it is asked to, so nobody has to kill it", async () => {
  const root = workspace("retire");
  fs.mkdirSync(path.join(root, ".deed"), { recursive: true });
  const server = start(root, 0, null, { exit: false });
  const port = await new Promise((resolve) => {
    const see = () => (server.address()?.port ? resolve(server.address().port) : setTimeout(see, 10));
    see();
  });
  const res = await fetch("http://127.0.0.1:" + port + "/__deed/retire", { method: "POST" });
  assert.equal(res.status, 200, "让位的话说得出");
  const who = await res.json();
  assert.equal(who.ok, true);
  assert.equal(who.pid, process.pid, "退的是它自己");
  await new Promise((resolve) => setTimeout(resolve, 200));
  const gone = await fetch("http://127.0.0.1:" + port + "/__deed").then(() => false).catch(() => true);
  assert.equal(gone, true, "说完就收摊：那一格空出来了");
});

test("a panel answers who it is, so nothing has to guess", async () => {
  const root = workspace("identity");
  fs.mkdirSync(path.join(root, ".deed"), { recursive: true });
  const server = start(root, 0);
  const port = await new Promise((resolve) => {
    const see = () => (server.address()?.port ? resolve(server.address().port) : setTimeout(see, 10));
    see();
  });
  try {
    const res = await fetch("http://127.0.0.1:" + port + "/__deed");
    const who = await res.json();
    assert.equal(who.deed, true, "这个号上是 deed 的面板");
    assert.equal(path.resolve(who.root), path.resolve(root), "是这一份账本的面板，不是别的工作区的");
    assert.equal(who.port, port, "它自己说得出自己在哪一格");
    assert.equal(who.build, buildNow(), "它手里的代码是哪一版也说得出——这就是旧渲染能被发现的原因");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("the one write the panel accepts is a gate, and signing happens there", async () => {
  const root = workspace("gate-panel");
  const run = (...args) =>
    launchSync(process.execPath, [path.join(import.meta.dirname, "..", "cli", "deed.mjs"), ...args], {
      cwd: root,
      encoding: "utf8",
      env: { ...process.env, DEED_NO_PANEL: "1" },
    });
  run("init");
  run("open", "--goal", "开始");
  assert.equal(run("mechanism", "disable", "archive").status, 0, "这一条只看签收闸，不让归档另开一期");
  addTask(root, "改重放", "同账本同文档");
  fs.mkdirSync(path.join(root, "core"), { recursive: true });
  fs.writeFileSync(path.join(root, "core", "a.mjs"), "a\n");
  assert.equal(deliverTask(root, "T1", "写完了", { file: "core/a.mjs" }).status, 0, "勾上就是交付");
  // 结论写进结论文件，--submit 记账；命令面本身不再有结论开关。
  assert.equal(run("review", "--segment", "S01.1").status, 0, "命令面自己就能出清单（第 42 版起）");
  assert.equal(readEvents(root).filter((one) => one.k === "review.brief").length, 1, "账本上只有一份");
  assert.equal(answer(root, "S01.1", { verdict: "通过", rows: [{ id: "T1", verdict: "met" }] }).status, 0);

  const server = start(root, 0);
  await new Promise((resolve) => server.once("listening", resolve));
  const port = server.address().port;
  const post = (body, headers = {}) =>
    new Promise((resolve) => {
      const req = http.request(
        { host: "127.0.0.1", port, method: "POST", path: "/gate", agent: false, headers: { "content-type": "application/json", ...headers } },
        (res) => {
          let text = "";
          res.on("data", (chunk) => (text += chunk));
          res.on("end", () => resolve({ status: res.statusCode, body: text ? JSON.parse(text) : null }));
        },
      );
      req.end(JSON.stringify(body));
    });
  try {
    // 判决那一层的按钮退场了：段由活自己关，页面上只剩签收。
    const waiting = await model(port);
    assert.equal(waiting.projects[0].dossiers[0].gate.open, true, "段都关了、每条都有着落：签收的闸开在这里");
    assert.doesNotMatch(JSON.stringify(waiting), /judgement/, "判决那一格不在模型里");

    const foreign = await post({ action: "sign", words: "可以" }, { origin: "http://evil.example" });
    assert.equal(foreign.status, 403, "别的站点发来的按不动");

    const gone = await post({ action: "judgement", segment: "S01.1" });
    assert.equal(gone.status, 400, "判决退场了");
    assert.match(gone.body.why, /退场了：段由活有没有着落自己关/u, "拒绝的理由与写侧同一句");

    // 写入只剩「开始审查」与「签收」两次：按别的动作一律是「不认这个闸」。
    const period = await post({ action: "period-review", segment: "S01.1" });
    assert.equal(period.status, 400, "面板没有这个闸");
    assert.match(period.body.why, /面板不认这个闸/u, "面板只认 review-start 与 sign");

    const closed = fold(readEvents(root)).sessions[0].segments[0];
    assert.equal(closed.closedAt !== null, true, "交完最后一条活，这一段自己关了");
    assert.equal(closed.verdict, "pass", "审查的结论记录在账本上");
    assert.equal((await model(port)).projects[0].dossiers[0].gate.open, true, "段都判过、每条都有着落：签收的闸开在这里");

    const pressed = await post({ action: "sign", words: "可以，就这样" });
    assert.equal(pressed.status, 200, JSON.stringify(pressed.body));
    const signed = fold(readEvents(root)).sessions[0];
    assert.equal(signed.closeKind, "signed");
    assert.equal(signed.sign.words, "可以，就这样");
    assert.equal(signed.sign.by, "user", "按下的人是用户");
    assert.equal(signed.sign.via, "panel", "账本要读得出这一下是从哪按的");

    const again = await post({ action: "sign", words: "再签一次" });
    assert.equal(again.status, 400, "签过的一期不再有闸");
    assert.match(again.body.why, /签收|搁下/);

    // 条件不满足就不画那个按钮：签过的一期上没有签收闸，也没有可推翻的结论。
    assert.equal((await model(port)).projects[0].dossiers[0].gate.open, false, "签过的一期上不再有闸");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

// 原话是可选的注脚：空着按下去也要成立。从前校验用 need() 把空串当成缺字段，
// 闸开着、人在面板上按下去，账本只回一句「事件 sign 缺少 words」——这一条是现场报上来的。
test("a signature lands with the words box left empty", () => {
  const root = workspace("sign-without-words");
  assert.equal(boot(root, "空了也认").status, 0);
  assert.equal(addTask(root, "一件事", "c").status, 0);
  assert.equal(deliverTask(root, "T1", "写完了").status, 0);
  // applyGate 返回重放过后的 doc；它不抛就是账本落下了这一行。
  assert.doesNotThrow(() => applyGate(root, { action: "sign", words: "   " }));
  const signed = fold(readEvents(root)).sessions[0];
  assert.equal(signed.closeKind, "signed");
  assert.equal(signed.sign.words, "", "空着就是空着：不替人补一句原话");
  assert.equal(signed.sign.by, "user");
});

// 什么时候收摊是一个判断，不是一段等待：把它抽出来直接验，免得靠真实时间卡线。
test("the panel retires on idle only when nobody is watching", () => {
  const now = 1_000_000;
  const idle = 60_000;
  assert.equal(shouldRetire({ streams: 1, lastRequest: now - 10 * idle, idle, now }), false, "页面连着：一直不收");
  assert.equal(shouldRetire({ streams: 0, lastRequest: now - idle + 1, idle, now }), false, "还没到闲置线");
  assert.equal(shouldRetire({ streams: 0, lastRequest: now - idle, idle, now }), true, "到了就退");
});

// 出清单只在面板上按：命令行那条路一律关着（--panel 已经不在命令面上），
// 而面板自己写那一行——账本上 by:user / via:panel 才说明这一行是人按的。
test("a sheet says in the ledger which channel handed it out", () => {
  const cwd = workspace("panel-review-start");
  boot(cwd, "开始");
  addTask(cwd, "做一", "跑得通");
  deliverTask(cwd, "T1", "跑了：跑得通", { file: "a.md" });

  const cli = deed(cwd, "review", "--segment", "S01.1");
  assert.equal(cli.status, 0, "命令面自己出清单");
  const made = readEvents(cwd).filter((ev) => ev.k === "review.brief");
  assert.equal(made.length, 1, "只落一行");
  assert.equal(made[0].by, "agent", "名字由通道决定：命令写的记 agent");
  assert.equal(made[0].via, "cmd", "账本上读得出这一行是从命令来的");

  // 撤回之后再走面板那一按：同一条账，落款换成 user/panel。
  assert.equal(deed(cwd, "review", "--segment", "S01.1", "--withdraw", "--why", "换个通道再出一份").status, 0);
  const pressed = applyGate(cwd, { action: "review-start", segment: "S01.1" });
  assert.equal(pressed.ev.k, "review.brief");
  assert.equal(pressed.ev.by, "user", "名字由通道决定：面板按的记 user");
  assert.equal(pressed.ev.via, "panel");
  const line = fold(readEvents(cwd)).sessions[0].briefs.at(-1);
  assert.equal(line.by, "user");
  assert.equal(line.via, "panel", "账本上读得出这一行是从面板来的");
  assert.deepEqual(line.tasks, ["T1"]);
});

// 面板闸只问一处：页面画的是闸表，按下去也必须过同一张表。
// 从前 board/gate/* 各自 demand 一遍，于是同一个状态有两份答案——页面说「这一段不用审」，
// POST 却发得出一份没人该审的清单（冻住那一段、白占一个审查者），体检十二条全绿也看不见。
test("the panel refuses a gate the table says is shut, so the page and the write ask one place", () => {
  const cwd = workspace("gate-asks-the-table");
  assert.equal(boot(cwd, "开始").status, 0);
  addTask(cwd, "还没做的一条", "还没做");
  const doc = fold(readEvents(cwd));
  const gate = gatesOf(doc, doc.config).review;
  assert.equal(gate.open, false, "没有交付、也没有记录在账本上结论：这一段不用审");
  let said = "";
  try {
    applyGate(cwd, { action: "review-start" });
  } catch (err) {
    said = err.message;
  }
  assert.equal(said, gate.why, "拒的那句话就是闸表那一句，不是另写一份");
  assert.equal(fold(readEvents(cwd)).sessions[0].briefs.length, 0, "账本里不多一份清单");
});

// 清单预排的段只在队列里：轮到它之前，面板上的「开始审查」也不该能按。
// 命令行那条路已经关死（出清单只在面板上按），所以这条规矩只能落在这个闸上。
test("a queued segment cannot be sent for review from the panel either", () => {
  const cwd = workspace("gate-queued-segment");
  assert.equal(boot(cwd, "开始").status, 0);
  const plan = planFile(cwd);
  fs.mkdirSync(path.dirname(plan), { recursive: true });
  fs.writeFileSync(plan, ["# 这一期要做成什么", "分批做。", "", "## 段", "- ? 先做这一条", "  标准：看：在账本里（命令退出 0）", "", "## 段", "- ? 下一段的一条", "  标准：看：等轮到再做（命令退出 0）", ""].join("\n"), "utf8");
  assert.equal(deed(cwd, "submit").status, 0, "两节都进了账本");
  let said = "";
  try {
    applyGate(cwd, { action: "review-start", segment: "S01.2" });
  } catch (err) {
    said = err.message;
  }
  assert.match(said, /S01\.2 排队中/u, "排队的段按不动");
  const doc = fold(readEvents(cwd));
  assert.equal(doc.sessions[0].briefs.length, 0, "账本上不多一份清单");
});

// 闸的检查在写事务外面（为了先把话说回去），所以两个标签页各按一次时，两次都可能先通过。
// 锁里那次复检是兜底：同一个 gatesOf、同一份锁内的 doc，第二份清单不落。
test("the lock-time recheck refuses a second sheet even after the outer check passed", () => {
  const cwd = workspace("gate-recheck");
  boot(cwd, "开始");
  addTask(cwd, "做一", "跑得通");
  deliverTask(cwd, "T1", "跑了：跑得通");
  const review = (doc) => gatesOf(doc, doc.config).review;
  const first = fold(readEvents(cwd));
  assert.equal(review(first).open, true, "第一份还没出：闸开着");
  assert.equal(recheck(first, review, null).open, true, "锁里复检同一份账本，也开着");

  assert.equal(applyGate(cwd, { action: "review-start", segment: "S01.1" }).ev.k, "review.brief");
  const after = fold(readEvents(cwd));
  assert.throws(() => recheck(after, review, null), /正在判/u, "第二份落不下去：锁里看到已经有一份在判");
  assert.doesNotMatch(JSON.stringify(review(after).reuse ?? ""), /^$/, "闸表把那一份的路径交回来了");
});

// 一堆期待签时一次收完：一次 POST 带 sessions 数组，一期一条 sign。
// 有一条签不成（已签过、或还有缺口）就整批不写——账本要么全落要么一字不落。
test("a batch of periods signs in one press, and refuses when any of them cannot", () => {
  const root = workspace("batch-sign");
  boot(root, "开始");
  addTask(root, "一", '看："a"');
  assert.equal(deliverTask(root, "T1", "写了一").status, 0);
  assert.equal(deed(root, "open", "--goal", "第二期").status, 0);
  addTask(root, "二", '看："b"');
  assert.equal(deliverTask(root, "T2", "写了二").status, 0);

  const two = fold(readEvents(root)).sessions;
  assert.equal(two.length, 2);
  const both = applyGate(root, { action: "sign", sessions: ["S01", "S02"], words: "这一批我都认了" });
  assert.deepEqual(both.signed, ["S01", "S02"], "一次按，两期都签");
  const after = fold(readEvents(root)).sessions;
  assert.equal(after[0].closeKind, "signed");
  assert.equal(after[1].closeKind, "signed");
  assert.equal(after[1].sign.words, "这一批我都认了", "一句话记在两期上");
  // 再按一次：两期都签过了，整批拒。
  assert.throws(() => applyGate(root, { action: "sign", sessions: ["S01", "S02"], words: "再签" }), /签收|搁下/u);
});
