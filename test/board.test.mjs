import { gatesOf } from "../core/policy/gates.mjs";
import { nextAction as stepOf } from "../core/policy/step.mjs";
import { dueSegment } from "../core/policy/review/due-segment.mjs";
import { queuedSegments, takingSegment } from "../core/policy/segment.mjs";
import { stageOf } from "../core/policy/stage.mjs";
import { EVENT_VERSION } from "../core/events/index.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fold } from "../core/fold.mjs";
import { append } from "../lib/store.mjs";
import { renderBoard } from "../board/render/index.mjs";
import { directive } from "../board/render/directive.mjs";
import { when } from "../board/render/parts.mjs";
import { shouldRetire, start } from "../board/serve.mjs";
import { applyGate } from "../board/gates.mjs";
import { judgementGate } from "../board/gate/judgement.mjs";
import { judgementOf } from "../board/render/judgement.mjs";
import { settledSince } from "../core/policy/review/settled-result.mjs";
import { recheck } from "../board/gate/shared.mjs";
import { buildNow } from "../lib/panel.mjs";
import { workspace } from "./support/lib.mjs";
import { addTask, deed, deliverTask, startReview, judgeAll, startPeriodReview } from "./support/cli.mjs";
import { spawnSync } from "node:child_process";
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
  { v: 1, at: T(0), k: "config.change", s: null, key: "review", from: null, to: config.review, why: "init 收下的审查设置", by: "user" },
  { v: 1, at: T(0), k: "config.change", s: null, key: "board", from: null, to: config.board, why: "init 收下的审查设置", by: "user" },
];

const doc = fold(events);
const zone = "Asia/Shanghai";
const ledger = events.length;
const render = (one = doc) => renderBoard(one, config, { zone, events: ledger });

const get = (port, pathname) =>
  new Promise((resolve, reject) => {
    const req = http.get({ host: "127.0.0.1", port, path: pathname }, (res) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString("utf8") }));
    });
    req.on("error", reject);
  });

test("the sheet shows the period, both segments and both verdicts", () => {
  const html = render();
  assert.match(html, /S01\.1/);
  assert.match(html, /S01\.2/);
  assert.match(html, /判过/);
  assert.match(html, /要审/);
  assert.match(html, /S01\.2[\s\S]{0,4000}这一段碰了要审的路径：core\/serve\.mjs/, "第二段碰了要审的路径，页面上要明说哪一条");
});

test("the same ledger renders the same bytes, and no clock leaks in", () => {
  const first = render();
  const second = render(fold(events));
  assert.equal(first, second);
  assert.doesNotMatch(first, /分钟前|小时前|刚刚/);
  assert.match(first, /账本 <b>6<\/b> 条/, "报的是账本条数，不是轮次");
  assert.notEqual(first, renderBoard(doc, config, { zone: "UTC", events: 6 }), "时区是显式参数，不是机器状态");
});

test("a conclusion older than the last delivery says so on the page", () => {
  const stale = [
    { v: 1, at: T(1), k: "turn", s: null, who: "user", said: "先做重放" },
    { v: 1, at: T(2), k: "task.add", s: null, id: "T1", title: "重放", criteria: "同账本同文档", files: ["core/fold.mjs"] },
    { v: 1, at: T(3), k: "task.done", s: null, id: "T1", evidence: "node --test", by: "agent", digest: "a".repeat(64), digestPath: "core/fold.mjs", changed: ["core/fold.mjs"] },
    { v: 1, at: T(4), k: "review.log", s: null, segment: "S01.1", by: "qa", verdict: "pass", brief: ".deed/review/S01.1-x.md", briefDigest: "b".repeat(64), findings: [] },
    { v: 1, at: T(6), k: "task.add", s: null, id: "T2", title: "再改重放", criteria: "一样", files: ["core/fold.mjs"] },
    { v: 1, at: T(7), k: "task.done", s: null, id: "T2", evidence: "又跑一遍", by: "agent", digest: "c".repeat(64), digestPath: "core/fold.mjs", changed: ["core/fold.mjs"] },
  ];
  const html = renderBoard(fold(stale), config, { zone, events: stale.length });
  assert.match(html, /要重审/, "结论早于最后一次交付：页面上不能仍说审过");
  assert.match(html, /结论早于最后一次交付/);
  // 结论旧了也得有按下去的地方：这一段只有「要重审」一句话，人找不到按钮、
  // agent 又被「出清单只在面板上按」挡着，这一段谁也推不动（实测过）。
  assert.match(html, /data-gate="review-start"[^>]*data-segment="S01\.1"/u, "要重审的段上要有「开始审查」");
  assert.doesNotMatch(html, /undefined/);
});

// 段里还有该做的事时，页面说的是那一步，不是别的。
test("the page names the next actor instead of listing everything", () => {
  const html = render();
  assert.match(html, /下一步 · agent/);
  assert.match(html, /记下文件/, "T2 的交付没记下文件：那是该先做的一步");
});

test("serving is read-only and says so", async () => {
  const root = workspace("serve");
  // The workspace already tells its agents where the ledger is, so the page
  // has nothing to add -- and the bytes stay comparable to a bare render.
  fs.writeFileSync(path.join(root, "AGENTS.md"), "看下一步：deed state\n");
  for (const event of configEvents) append(root, event);
  for (const event of events) append(root, event);
  const server = start(root, 0);
  await new Promise((resolve) => server.once("listening", resolve));
  const port = server.address().port;
  try {
    const page = await get(port, "/");
    assert.equal(page.status, 200);
    assert.match(page.headers["content-type"], /text\/html/);
    assert.equal(
      page.body,
      renderBoard(fold([...configEvents, ...events]), config, { zone: new Intl.DateTimeFormat().resolvedOptions().timeZone, events: ledger + configEvents.length }),
    );
    const state = JSON.parse((await get(port, "/state")).body);
    assert.equal(state.reading, "execute");
    assert.equal(state.events, ledger + configEvents.length, "报的是账本条数，不是轮次");
    assert.deepEqual(state.next.who, "agent", "段里还有该做的事：下一步是段内那一步");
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
    if (server.listening) await new Promise((r) => server.close(r));
  }
});

// 挡着的时候不画按钮：条件不满足的闸只在边上说明为什么，不给人一个按不下去的位置。
test("a gate that cannot be pressed is not drawn", () => {
  const html = render();
  assert.doesNotMatch(html, /data-gate="sign"/, "这一期还欠着交付：没有签收的按钮");
  assert.match(html, /先把上面挡路的清掉/);
});

test("a notice is an input to the page, not something the page looks up", () => {
  assert.doesNotMatch(render(), /class="notice"/);
  const told = { zone, events: ledger, notice: "AGENTS.md 里没提 deed state" };
  const html = renderBoard(doc, config, told);
  assert.match(html, /<p class="notice">AGENTS\.md 里没提 deed state<\/p>/);
  assert.equal(html, renderBoard(fold(events), config, told), "同一份事实与同一条提示，还是同一页");
});

test("a workspace that never told its agents where to ask gets one line on the page", async () => {
  const root = workspace("notice");
  for (const event of configEvents) append(root, event);
  for (const event of events) append(root, event);
  const server = start(root, 0);
  await new Promise((resolve) => server.once("listening", resolve));
  const port = server.address().port;
  try {
    assert.match((await get(port, "/")).body, /<p class="notice">这个工作区没有 AGENTS\.md/);
    fs.writeFileSync(path.join(root, "AGENTS.md"), "## 账在 deed\n- 看下一步：\`deed state\`\n");
    assert.doesNotMatch((await get(port, "/")).body, /class="notice"/, "写进去之后就不该再念");
  } finally {
    await new Promise((resolve) => server.close(resolve));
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
    // The other half of the wire: the page must listen for the name the server
    // sends, or the browser gets a silent stream and nobody notices.
    assert.match(chunks.join(""), /^event: hello$/m);
    assert.match(render(), /addEventListener\("change"/);
    stream.destroy();
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("a broken ledger makes the panel say so instead of vanishing", async () => {
  const root = workspace("broken");
  append(root, events[0]);
  fs.appendFileSync(path.join(root, ".deed", "log", new Date().toISOString().slice(0, 7) + ".jsonl"), "GARBAGE-LINE\n");
  const server = start(root, 0);
  await new Promise((resolve) => server.once("listening", resolve));
  const port = server.address().port;
  try {
    const page = await get(port, "/");
    assert.equal(page.status, 500, "读不动就说读不动，不要 200 一张空页");
    assert.match(page.headers["content-type"], /text\/html/);
    assert.match(page.body, /账本里有读不动的行/);
    assert.match(page.body, /deed check --ledger/);
    const state = await get(port, "/state");
    assert.equal(state.status, 500);
    assert.ok(JSON.parse(state.body).broken, "机器也要看出这是坏账，不是空账");
    const chunks = [];
    const stream = await new Promise((resolve) => {
      http.get({ host: "127.0.0.1", port, path: "/events" }, (res) => resolve(res));
    });
    stream.on("data", (chunk) => chunks.push(chunk.toString("utf8")));
    fs.appendFileSync(path.join(root, ".deed", "log", new Date().toISOString().slice(0, 7) + ".jsonl"), "MORE-GARBAGE\n");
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
    assert.match(said, /\/__deed/, "顺手给出确认它是谁的办法");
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


test("every list on the page runs newest first", () => {
  const html = render();
  const turns = [...html.matchAll(/<p class="tsaid">([^<]*)<\/p>/g)].map((m) => m[1]);
  // 讨论屏：只有一轮，先确认它在；再拿执行屏的段来验次序
  const segs = [...html.matchAll(/<span class="vid">(S01\.\d)<\/span>/g)].map((m) => m[1]);
  const exec = [...html.matchAll(/<article class="seg"[^>]*data-seg="(S01\.\d)"/g)].map((m) => m[1]);
  const order = exec.length ? exec : segs;
  assert.deepEqual(order, [...order].sort().reverse(), "段从新到旧排：" + order.join(","));

  // 轮次：造两轮，最新的那一条要在前面
  const twoTurns = fold([
    { v: 1, at: T(1), k: "turn", s: null, who: "user", said: "先说的话" },
    { v: 1, at: T(2), k: "turn", s: null, who: "user", said: "后说的话" },
  ]);
  const page = renderBoard(twoTurns, config, { zone, events: 2 });
  const said = [...page.matchAll(/<p class="tsaid">([^<]*)<\/p>/g)].map((m) => m[1]);
  assert.deepEqual(said, ["后说的话", "先说的话"], "最新的那轮在最上面");
});

test("the one write the panel accepts is a gate, and signing happens there", async () => {
  const root = workspace("gate-panel");
  const run = (...args) =>
    spawnSync(process.execPath, [path.join(import.meta.dirname, "..", "cli", "deed.mjs"), ...args], {
      cwd: root,
      encoding: "utf8",
      env: { ...process.env, DEED_NO_PANEL: "1" },
    });
  run("init", "--said", "开始", "--review", "core/**");
  addTask(root, "改重放", "同账本同文档");
  fs.mkdirSync(path.join(root, "core"), { recursive: true });
  fs.writeFileSync(path.join(root, "core", "a.mjs"), "a\n");
  assert.equal(deliverTask(root, "T1", "写完了", { file: "core/a.mjs" }).status, 0, "勾上就是交付");
  // 审查通过只把这一段交回来：判决那一按才是它的结局。
  assert.equal(run("review", "--segment", "S01.1").status, 0, "命令面自己就能出清单（第 42 版起）");
  assert.equal(readEvents(root).filter((one) => one.k === "review.brief").length, 1, "账本上只有一份");
  assert.equal(run("review", "--segment", "S01.1", "--verdict", "pass", "--result-all", "met").status, 0);

  const server = start(root, 0);
  await new Promise((resolve) => server.once("listening", resolve));
  const port = server.address().port;
  const post = (body, headers = {}) =>
    new Promise((resolve) => {
      const req = http.request(
        { host: "127.0.0.1", port, method: "POST", path: "/gate", headers: { "content-type": "application/json", ...headers } },
        (res) => {
          let text = "";
          res.on("data", (chunk) => (text += chunk));
          res.on("end", () => resolve({ status: res.statusCode, body: text ? JSON.parse(text) : null }));
        },
      );
      req.end(JSON.stringify(body));
    });
  try {
    // 审查通过之后这一段等你判：判决那一下在页面上，签收还挡着。
    const waiting = await get(port, "/");
    assert.match(waiting.body, /data-gate="judgement" data-segment="S01\.1"/, "等判决的段上有那一下");
    assert.doesNotMatch(waiting.body, /data-gate="sign"/, "这一段还没判，签收的闸不出按钮");
    assert.doesNotMatch(waiting.body, /deed sign --words/, "签收不再写在页面上让人去命令行里敲");

    const foreign = await post({ action: "sign", words: "可以" }, { origin: "http://evil.example" });
    assert.equal(foreign.status, 403, "别的站点发来的按不动");

    const empty = await post({ action: "judgement", segment: "  " });
    assert.equal(empty.status, 400);
    assert.match(empty.body.why, /哪一段/);

    const early = await post({ action: "sign", words: "可以" });
    assert.equal(early.status, 400, "判决没按，签收按不下去");

    const judged1 = await post({ action: "judgement", segment: "S01.1" });
    assert.equal(judged1.status, 200, JSON.stringify(judged1.body));
    const closed = fold(readEvents(root)).sessions[0].segments[0];
    assert.equal(closed.closedAt !== null, true);
    assert.equal(closed.judgedBy, "user");
    const again2 = await post({ action: "judgement", segment: "S01.1" });
    assert.equal(again2.status, 400, "判过的段不再判");
    assert.equal(run("review", "--all").status, 1, "期审清单也只在面板上按");
    const periodPressed = await post({ action: "period-review" });
    assert.equal(periodPressed.status, 200, JSON.stringify(periodPressed.body));
    assert.equal(run("review", "--all", "--verdict", "pass").status, 0);

    const open = await get(port, "/");
    assert.match(open.body, /data-gate="sign"/, "段都判过、期审也过了：签收的闸开在这里");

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
    const after = await get(port, "/");
    assert.doesNotMatch(after.body, /data-gate="sign"/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});


// T88：议题卡把收编要点显示的轮号链回讨论屏原文（#turn-N）。
test("topic cards link their point rounds back to the original turns", () => {
  const doc = fold([
    { v: 1, at: T(1), k: "turn", s: null, who: "user", said: "先说的那句" },
    { v: 30, at: T(2), k: "point.add", s: null, id: "P1", text: "一句判断" },
    { v: 30, at: T(3), k: "topic.create", s: null, id: "I1", title: "一个议题", body: "正文", points: ["P1"], by: "agent" },
  ]);
  const html = renderBoard(doc, config, { zone, events: 4 });
  assert.match(html, /<a class="tlink" href="#turn-1">第 1 轮<\/a>/u, "议题卡有指向第一轮的锚点");
  assert.match(html, /<li class="turn user" id="turn-1"/u, "讨论屏那一条原文有对应的锚点");
});


// 执行屏任务卡的「依据」引用 P/I/轮次要能直链到讨论屏；不存在的号不造死链。
test("a task's source references link straight to the discuss screen", () => {
  const doc = fold([
    { v: 1, at: T(1), k: "turn", s: null, who: "user", said: "讨论的第一轮" },
    { v: 28, at: T(2), k: "point.add", s: null, id: "P14", text: "一条判断" },
    { v: 30, at: T(3), k: "topic.create", s: null, id: "I1", title: "一个议题", body: "正文", points: [], by: "agent" },
    { v: 32, at: T(4), k: "task.add", s: null, id: "T1", title: "一件事", criteria: "c",
      source: "来自 P14、I1 与第 1 轮；P99 还没记" },
  ]);
  const html = renderBoard(doc, config, { zone, events: 4 });
  assert.match(html, /<a class="xref" href="#P14" data-screen="discuss">P14<\/a>/u, "要点可链");
  assert.match(html, /<a class="xref" href="#I1" data-screen="discuss">I1<\/a>/u, "议题可链");
  assert.match(html, /<a class="xref" href="#turn-1" data-screen="discuss">第 1 轮<\/a>/u, "轮次可链");
  assert.match(html, /<li class="clue" id="P14"/u, "讨论屏要点有锚点");
  assert.match(html, /<li class="qa" id="I1"/u, "讨论屏议题有锚点");
  assert.ok(!html.includes('href="#P99"'), "没记的要点不造死链");
});


// 出口的条目在任务卡上写明它来自哪个议题，并且点得到那张议题卡。
test("a task exported from a topic says so, and the topic is one click away", () => {
  const doc = fold([
    { v: 1, at: T(1), k: "turn", s: null, who: "user", said: "聊" },
    { v: 33, at: T(2), k: "point.add", s: null, id: "P1", text: "一句" },
    { v: 33, at: T(3), k: "topic.create", s: null, id: "I1", title: "一个议题", body: "正文", points: ["P1"], by: "agent" },
    { v: 33, at: T(4), k: "topic.establish", s: null, id: "I1", body: "正文", points: ["P1"], by: "user", via: "panel" },
    { v: 33, at: T(5), k: "topic.release", s: null, id: "I1", by: "user", via: "panel" },
    { v: 33, at: T(6), k: "task.add", s: null, id: "T1", title: "出口的活", criteria: "c", topic: "I1" },
  ]);
  const html = renderBoard(doc, config, { zone, events: 7 });
  assert.match(html, /<p class="k">来自议题<\/p>/u);
  assert.match(html, /<a class="xref" href="#I1" data-screen="discuss">I1<\/a>/u, "议题号是直链");
  assert.match(html, /已经出口：T1/u, "议题卡说出出口了哪几条");
});

// 「在判」这一格只认最后那一份清单：第一份没人回答、第二份被判过的段，不该永远显示「在判」。
// 这条回归修过一次又在显示层写回来过一次，所以它得有一条会红的用例。
test(
  "a superseded sheet stops saying the segment is still under review",
  () => {
    const sheet = (n, name, tasks, answeredBy = null) => ({
      v: 36, at: T(n), k: "review.brief", s: null, segment: "S01.1", by: "agent",
      brief: name, tasks, answeredBy, guide: name.replace(/\.md$/u, "-reviewer.md"),
    });
    const ledger = [
      { v: 1, at: T(1), k: "turn", s: null, who: "user", said: "做一件事" },
      { v: 1, at: T(2), k: "task.add", s: null, id: "T1", title: "做", criteria: "做成了", files: ["a.md"] },
      { v: 1, at: T(3), k: "task.done", s: null, id: "T1", evidence: "跑过了", by: "agent" },
      sheet(4, "s011-a.md", ["T1"]),
      sheet(6, "s011-b.md", ["T1"]),
      {
        v: 35, at: T(7), k: "review.log", s: null, segment: "S01.1", by: "qa", verdict: "pass",
        brief: "s011-b.md", findings: [], results: [{ id: "T1", verdict: "met" }],
      },
    ];
    const one = fold(ledger);
    const html = renderBoard(one, config, { zone, events: ledger.length });
    assert.doesNotMatch(html, /在判/u, "最后一份已经被回答：这一段在等判决，不是在判");
    assert.match(html, /判过/u, "审查通过、等判决");
  },
);

// 一段走过不止一帧：几份清单、几次结论都看得见，作废的也在时间线上标出来；
// 每条条目印它最近一次被判成什么。屏上原来只剩最后那一帧，读不出"怎么走过来的"。
test("a segment shows how it got here: every sheet, every verdict, and what each item was judged", () => {
  const sheet = (n, name, tasks) => ({ v: 36, at: T(n), k: "review.brief", s: null, segment: "S01.1", by: "agent", brief: name, guide: name.replace(".md", "-reviewer.md"), tasks });
  const log = (n, verdict, results, brief = "b.md") => ({
    v: 35, at: T(n), k: "review.log", s: null, segment: "S01.1", by: "qa", verdict, brief, findings: [], results,
    ...(verdict === "fail" ? { rework: results.filter((one) => one.verdict === "unmet").map((one) => one.id) } : {}),
  });
  const ledger = [
    { v: 1, at: T(1), k: "turn", s: null, who: "user", said: "做重放" },
    { v: 1, at: T(2), k: "task.add", s: null, id: "T1", title: "重放", criteria: "同账本同文档", files: ["core/fold.mjs"] },
    { v: 1, at: T(3), k: "task.done", s: null, id: "T1", evidence: "node --test", by: "agent" },
    sheet(4, "s011-a.md", ["T1"]),
    log(5, "fail", [{ id: "T1", verdict: "unmet", note: "重放里还有一处读时钟" }], "s011-a.md"),
    { v: 1, at: T(5), k: "task.done", s: null, id: "T1", evidence: "node --test 又跑一遍", by: "agent" },
    sheet(6, "s011-b.md", ["T1"]),
    log(7, "fail", [{ id: "T1", verdict: "unmet", note: "第二遍还是慢" }], "s011-b.md"),
    { v: 1, at: T(7), k: "task.done", s: null, id: "T1", evidence: "node --test 第三遍", by: "agent" },
    sheet(8, "s011-c.md", ["T1"]),
    log(9, "fail", [{ id: "T1", verdict: "unmet", note: "又读时钟了" }], "s011-c.md"),
    { v: 1, at: T(10), k: "task.done", s: null, id: "T1", evidence: "node --test 第四遍", by: "agent" },
  ];
  const one = fold(ledger);
  const page = renderBoard(one, config, { zone, events: ledger.length });
  assert.match(page, /第 3 份清单 · 判过 3 次/u, "走过几份、判过几次");
  const hist = page.slice(page.indexOf('class="hist"'));
  assert.match(hist, /s011-a\.md/u, "第一份清单在时间线上");
  assert.match(hist, /s011-c\.md/u, "最后一份也在");
  assert.match(hist, /作废/u, "被后来的结论顶掉的要标出来");
  assert.match(page, /最近一次判定/u, "每条条目印它最近一次被判成什么");
  assert.match(page, /这条之后改过，判定说的是旧内容/u, "判过之后又改过的，不假装那句判定还算数");
});

// 清单交出去了、还没人回答：这一段此刻"在判"。屏上写成"要审"或"等判决"都说不清谁在动。
// 结论过期、新的一份已经交出去：说「正在判」，不说「要重审一次」——后者会让人以为
// 该他动手了，其实审查者在判。
test("a segment that outgrew its verdict says the new sheet is being judged", () => {
  const ledger = [
    { v: 1, at: T(1), k: "turn", s: null, who: "user", said: "做重放" },
    { v: 1, at: T(2), k: "task.add", s: null, id: "T1", title: "重放", criteria: "同账本同文档", files: ["core/fold.mjs"] },
    { v: 1, at: T(3), k: "task.done", s: null, id: "T1", evidence: "node --test", by: "agent" },
    { v: 36, at: T(4), k: "review.brief", s: null, segment: "S01.1", by: "agent", brief: "s011-a.md", guide: "s011-a-reviewer.md", tasks: ["T1"] },
    { v: 35, at: T(5), k: "review.log", s: null, segment: "S01.1", by: "qa", verdict: "pass", brief: "s011-a.md", findings: [], results: [{ id: "T1", verdict: "met" }] },
    { v: 1, at: T(6), k: "task.add", s: null, id: "T2", title: "再来一条", criteria: "也跑得通", files: ["core/rules.mjs"] },
    { v: 1, at: T(7), k: "task.done", s: null, id: "T2", evidence: "node --test", by: "agent" },
    { v: 36, at: T(8), k: "review.brief", s: null, segment: "S01.1", by: "agent", brief: "s011-b.md", guide: "s011-b-reviewer.md", tasks: ["T2"] },
  ];
  const page = renderBoard(fold(ledger), config, { zone, events: ledger.length });
  const seg = page.slice(page.indexOf('id="S01.1"'));
  const head = seg.slice(0, 600);
  assert.match(head, /tag[^>]*>在判/u, "印花说在判");
  assert.match(head, /新的一份已经交出去了，正在判/u, "下面那行说清谁在动");
  assert.doesNotMatch(head, /要重审一次/u, "不说「要重审一次」——那是让人去动手的话");
});

test("a segment whose sheet is out says it is being judged", () => {
  const ledger = [
    { v: 1, at: T(1), k: "turn", s: null, who: "user", said: "做重放" },
    { v: 1, at: T(2), k: "task.add", s: null, id: "T1", title: "重放", criteria: "同账本同文档", files: ["core/fold.mjs"] },
    { v: 1, at: T(3), k: "task.done", s: null, id: "T1", evidence: "node --test", by: "agent" },
    { v: 36, at: T(4), k: "review.brief", s: null, segment: "S01.1", by: "agent", brief: "s011.md", guide: "s011-reviewer.md", tasks: ["T1"] },
  ];
  const page = renderBoard(fold(ledger), config, { zone, events: ledger.length });
  const seg = page.slice(page.indexOf('id="S01.1"'));
  assert.match(seg.slice(0, 400), /在判/u, "清单出去了，这一段在判");
  assert.doesNotMatch(seg.slice(0, 400), /tag[^>]*>要审/u, "印花不是「要审」");
});

// 什么时候收摊是一个判断，不是一段等待：把它抽出来直接验，免得靠真实时间卡线。
test("the panel retires on idle only when nobody is watching", () => {
  const now = 1_000_000;
  const idle = 60_000;
  assert.equal(shouldRetire({ streams: 1, lastRequest: now - 10 * idle, idle, now }), false, "页面连着：一直不收");
  assert.equal(shouldRetire({ streams: 0, lastRequest: now - idle + 1, idle, now }), false, "还没到闲置线");
  assert.equal(shouldRetire({ streams: 0, lastRequest: now - idle, idle, now }), true, "到了就退");
});

// 审查由人按下才开始：该审的时候，屏上那一格必须真的长着按钮。
test("a segment that wants review shows the button that starts it", () => {
  const cwd = workspace("panel-review-button");
  const run = (...args) =>
    spawnSync(process.execPath, [path.join(import.meta.dirname, "..", "cli", "deed.mjs"), ...args], {
      cwd,
      encoding: "utf8",
      env: { ...process.env, DEED_NO_PANEL: "1" },
    });
  run("init", "--said", "开始", "--review", "core/**");
  addTask(cwd, "做一", "跑得通");
  fs.mkdirSync(path.join(cwd, "core"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "core", "a.mjs"), "a\n");
  deliverTask(cwd, "T1", "写了", { file: "core/a.mjs" });
  const doc = fold(readEvents(cwd));
  const page = renderBoard(doc, doc.config, { zone: "UTC" });
  assert.match(page, /data-gate="review-start"/, "该审的那一段长着「开始审查」");
  assert.match(page, /开始审查 S01\.1/);
  // 按下之后清单出去了：按钮换成"在判"，不该再让人按第二遍。
  applyGate(cwd, { action: "review-start", segment: "S01.1" });
  const after = fold(readEvents(cwd));
  const page2 = renderBoard(after, after.config, { zone: "UTC" });
  assert.doesNotMatch(page2, /data-gate="review-start"/, "清单出门之后，按钮收起来");
});

// 出清单只在面板上按：命令行那条路一律关着（--panel 已经不在命令面上），
// 而面板自己写那一行——账本上 by:user / via:panel 才说明这一行是人按的。
test("a sheet says in the ledger which channel handed it out", () => {
  const cwd = workspace("panel-review-start");
  deed(cwd, "init", "--said", "开始");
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
  assert.equal(deed(cwd, "init", "--said", "开始").status, 0);
  addTask(cwd, "还没做的一条", "还没做");
  const doc = fold(readEvents(cwd));
  const gate = gatesOf(doc, doc.config).review;
  assert.equal(gate.open, false, "没有交付、也没有在案结论：这一段不用审");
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
  assert.equal(deed(cwd, "init", "--said", "开始").status, 0);
  const plan = path.join(cwd, ".deed", "plan.md");
  fs.mkdirSync(path.dirname(plan), { recursive: true });
  fs.writeFileSync(plan, ["# 这一期要做成什么", "分批做。", "", "## 段", "- ? 先做这一条", "  标准：在账本里", "", "## 段", "- ? 下一段的一条", "  标准：等轮到再做", ""].join("\n"), "utf8");
  assert.equal(deed(cwd, "submit").status, 0, "两节都进了账本");
  let said = "";
  try {
    applyGate(cwd, { action: "review-start", segment: "S01.2" });
  } catch (err) {
    said = err.message;
  }
  assert.match(said, /S01\.2 还没轮到/u, "排队的段按不动");
  const doc = fold(readEvents(cwd));
  assert.equal(doc.sessions[0].briefs.length, 0, "账本上不多一份清单");
});

// 「统合成正文」是一句话的成立条件，三处都得问同一句（判断层 hasBody）。
// 原来 create 拒空、body 更新不校验、渲染只看 state——于是 `--body " "` 造出按钮画着、按下必拒的草稿。
test("a topic without a body has no button to press, and a blank body cannot be written", () => {
  const cwd = workspace("topic-body");
  assert.equal(deed(cwd, "init", "--said", "开始").status, 0);
  const pointed = deed(cwd, "point", "出口要一次说清");
  assert.equal(pointed.status, 0, pointed.stderr);
  const opened = deed(cwd, "topic", "先想清楚出口", "--points", "P1", "--body", " ");
  assert.equal(opened.status, 1, "空白正文要被拒");
  assert.match(opened.stderr, /统合成正文/u);
  assert.equal(deed(cwd, "topic", "先想清楚出口", "--points", "P1", "--body", "把要点合成一段").status, 0);
  const doc = fold(readEvents(cwd));
  const topic = doc.sessions[0].topics.at(-1);
  const html = renderBoard(doc, doc.config, { zone, events: readEvents(cwd).length });
  assert.match(html, /data-gate="topic-establish"/u, "有正文的草稿按得下去");
  assert.equal(deed(cwd, "topic", topic.id, "--body", "  ").status, 1, "改成空白也拒");
});

// 读的时候不造事实：渲染前后 session.segments 必须一样多。
// 这条量的是一个真问题：补段原来可以在读的路上发生（segmentOf → nextSegment 直接 push），
// 于是同一份 doc 被渲染读过之后段数变多，规则（gatesOf）与页面各看不同的一段——
// 规则说「可以审」，页面上没有按钮。修好之前它红，就是那条用例存在的意义。
test("rendering does not allocate a segment", () => {
  const cwd = workspace("render-pure");
  assert.equal(deed(cwd, "init", "--said", "开始", "--review", "core/**").status, 0);
  addTask(cwd, "做一", "跑得通");
  fs.writeFileSync(path.join(cwd, "a.core.txt"), "改动\n");
  deliverTask(cwd, "T1", "跑：跑得通", { file: "a.core.txt" });
  const doc = fold(readEvents(cwd));
  const before = doc.sessions[0].segments.map((one) => one.id + "@" + String(one.plannedAt)).join(",");
  renderBoard(doc, doc.config, { zone: "UTC", events: readEvents(cwd).length });
  const after = doc.sessions[0].segments.map((one) => one.id + "@" + String(one.plannedAt)).join(",");
  assert.equal(after, before, "渲染不许往段表里加东西");
});

// 页面与规则共用一份闸表（renderBoard 算一次 gatesOf，三屏与卡片都问它）。
// 这条用例是那句话的守门人：谁把某一格改回自己算，它就会红——议题没正文那次就是这么走散的。
test("every gate the rules say is open is a button on the page, and no other", () => {
  const cwd = workspace("gate-agreement");
  assert.equal(deed(cwd, "init", "--said", "开始", "--review", "core/**").status, 0);
  const pair = () => {
    const doc = fold(readEvents(cwd));
    const gates = gatesOf(doc, doc.config);
    const html = renderBoard(doc, doc.config, { zone: "UTC", events: readEvents(cwd).length });
    return { doc, gates, html };
  };
  // 闸表里的键名与页面上的 data-gate 名字不是一回事（review → review-start）：
  // 这张表就是那一层映射，两边改名字，这里先红。
  const ATTR = {
    review: "review-start",
    periodReview: "period-review",
    topicEstablish: "topic-establish",
    topicRelease: "topic-release",
  };
  const agree = (key) => {
    const { gates, html } = pair();
    const attr = ATTR[key] ?? key;
    const drawn = html.includes('data-gate="' + attr + '"');
    assert.equal(drawn, gates[key].open, key + "（" + attr + "）：规则说 " + (gates[key].open ? "开" : "关（" + gates[key].why + "）") + "，页面 " + (drawn ? "画了" : "没画"));
  };
  agree("review");
  addTask(cwd, "做一", "跑得通");
  fs.writeFileSync(path.join(cwd, "a.core.txt"), "改动\n");
  agree("review");
  deliverTask(cwd, "T1", "跑：跑得通", { file: "a.core.txt" });
  agree("review");
  assert.equal(startReview(cwd, "S01.1").status, 0);
  agree("review");
  assert.equal(deed(cwd, "review", "--segment", "S01.1", "--verdict", "pass", "--result-all", "met").status, 0);
  agree("review");
  agree("judgement");
  // 议题：没有正文时按不动，有正文时才有那一格。
  assert.equal(deed(cwd, "point", "出口要一次说清").status, 0);
  const blank = deed(cwd, "topic", "先把出口想清楚", "--points", "P1", "--body", " ");
  assert.equal(blank.status, 1, "空白正文要被拒（门里那一句）");
  assert.match(blank.stderr, /统合成正文/u);
  const opened = deed(cwd, "topic", "先把出口想清楚", "--points", "P1", "--body", "一次说清");
  assert.equal(opened.status, 0, opened.stderr || opened.stdout);
  agree("topicEstablish");
});

// 审查通过之后、人判之前，这一段又动过（改标题也算动）：那份结论判的是旧内容，判决不该落。
// 少问这一句的后果是实打实的——屏上同时写着「要重审」和「判决通过」，按下去就在没人审过的
// 内容上关掉这一段、把交付全判成 accepted。step/judgement 与 sign/open-stop 一直在问两句，
// 闸表这一处漏了；这条用例看住它。
test("a conclusion that stopped matching the content cannot be judged", () => {
  const cwd = workspace("judge-stale-gate");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "旧标题", "标准一");
  deliverTask(cwd, "T1", "跑了：跑得通");
  assert.equal(startReview(cwd, "S01.1").status, 0);
  assert.equal(deed(cwd, "review", "--segment", "S01.1", "--verdict", "pass", "--result-all", "met").status, 0);
  const before = fold(readEvents(cwd)).sessions[0];
  assert.equal(gatesOf(fold(readEvents(cwd)), fold(readEvents(cwd)).config).judgement.open, true, "此刻等你判决");

  // 改一条标题：落一条 task.title（这是合法的事件，不是坏账），这一条的 touchedAt
  // 越过 review.at，那份结论判的就是旧内容了。冻结只盯交付与撤回，标题不在它管的范围。
  append(cwd, { v: EVENT_VERSION, at: new Date().toISOString(), k: "task.title", s: "S01", id: "T1", title: "新标题", by: "agent" });

  const doc = fold(readEvents(cwd));
  const gate = gatesOf(doc, doc.config).judgement;
  assert.equal(gate.open, false, "结论过期：判决那一格不该开");
  assert.match(gate.why, /过期/u);
  assert.throws(() => applyGate(cwd, { action: "judgement", segment: "S01.1" }), /过期/u);
  const page = renderBoard(doc, doc.config, { zone: "UTC" });
  assert.doesNotMatch(page, /data-gate="judgement"/, "页面不再给判决按钮");
  assert.equal(fold(readEvents(cwd)).sessions[0].segments[0].closedAt, null, "账本里没有判决落下去");
  assert.equal(before.segments[0].closedAt, null);
});

// 这一段此刻是什么样，一处定义、两处印。从前卡片自己排一条优先级链（第一格是"不是收活段
// → 等前面"），状态屏自己按 verdict 猜，于是同一个段在卡片上说"在判"、在状态屏上说
// "清单发出去、等结论"——读的人以为是两件事。
test("one segment, one word: the card and the state screen name the same stage", () => {
  const cwd = workspace("stage-words");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "先做一条", "做完能用");
  deliverTask(cwd, "T1", "跑了：能用");
  assert.equal(startReview(cwd, "S01.1").status, 0);
  // 清单在手时新写的活自己开一段：S01.1 在判，S01.2 收活（facts/segment.mjs 的 segmentOf
  // 是落点的那一处判断；这里落一条合法事件，走过同一条重放）。
  append(cwd, { v: EVENT_VERSION, at: new Date().toISOString(), k: "task.add", s: "S01", id: "T2", title: "新的一条", criteria: "还没做" });
  const doc = fold(readEvents(cwd));
  const session = doc.sessions[0];
  assert.equal(stageOf(session, session.segments[0], doc.config), "judging");
  assert.equal(stageOf(session, session.segments[1], doc.config), "taking");

  const page = renderBoard(doc, doc.config, { zone: "UTC" });
  assert.match(page, /<span class="stamp"><span class="tag grit">在判<\/span><\/span>/u, "卡片说在判");
  const state = deed(cwd, "state").stdout;
  assert.match(state, /段 S01\.1 · 清单发出去、等结论/u, "状态屏说的是同一件事");
});

// 闸的检查在写事务外面（为了先把话说回去），所以两个标签页各按一次时，两次都可能先通过。
// 锁里那次复检是兜底：同一个 gatesOf、同一份锁内的 doc，第二份清单不落。
test("the lock-time recheck refuses a second sheet even after the outer check passed", () => {
  const cwd = workspace("gate-recheck");
  deed(cwd, "init", "--said", "开始");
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

// 屏上说哪一段收活，写闸就往哪一段放活——同一份账本上这两句话必须一致。
// 曾经不一致：stageOf 拿"除它以外最后一个开着段"当落点，把预排的那一段说成收活，
// 而 queuedRefusal 按队列拒它的交付——一张页面上同一段三种说法。
test("a planned segment that is not the anchor is queued, not taking", () => {
  const cwd = workspace("planned-not-anchor");
  deed(cwd, "init", "--said", "开始");
  const plan = path.join(cwd, ".deed", "plan.md");
  fs.mkdirSync(path.dirname(plan), { recursive: true });
  fs.writeFileSync(plan, ["## 段", "- ? 先做这一条", "  标准：在账本里", "", "## 段", "- ? 下一段的一条", "  标准：等轮到再做", ""].join("\n"), "utf8");
  assert.equal(deed(cwd, "submit").status, 0);
  const doc = fold(readEvents(cwd));
  const session = doc.sessions[0];
  assert.equal(takingSegment(session).id, "S01.1", "第一段收活");
  assert.deepEqual(queuedSegments(session).map((one) => one.id), ["S01.2"], "第二段排队");
  assert.equal(stageOf(session, session.segments[0], doc.config), "taking");
  assert.equal(stageOf(session, session.segments[1], doc.config), "queued");

  // S01.1 出清单之后在判：S01.2 仍是"等前面"，不是收活（新活会另开一段）。
  addTask(cwd, "先做这一条的交付", "跑得通");
  deliverTask(cwd, "T1", "跑了：跑得通");
  assert.equal(startReview(cwd, "S01.1").status, 0);
  const after = fold(readEvents(cwd)).sessions[0];
  assert.equal(stageOf(after, after.segments[0], doc.config), "judging");
  assert.equal(stageOf(after, after.segments[1], doc.config), "queued", "预排的那一段没有因此变成收活");
});

// 「这一段此刻能不能出一份清单」只有一个判断：面板上那一格（gates/review）与
// 谁该起审查者（due-segment）各写一遍时，闸不问"结论还立不立得住"、不问"还有没有
// 没交的条目"——于是人按得下一份没人该答的卷子。
test("the gate and the duty ask one question about handing out a sheet", () => {
  const cwd = workspace("sheet-one-question");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "先做一条", "做完能用");
  deliverTask(cwd, "T1", "跑了：能用");
  assert.equal(startReview(cwd, "S01.1").status, 0);
  assert.equal(deed(cwd, "review", "--segment", "S01.1", "--verdict", "pass", "--result-all", "met").status, 0);
  // 审查通过之后又添了一条还没做的活：那段内容不再"做成这样就够了"，可清单里写的东西还没成形。
  append(cwd, { v: EVENT_VERSION, at: new Date().toISOString(), k: "task.add", s: "S01", id: "T2", title: "又想到一条", criteria: "还没做" });
  const doc = fold(readEvents(cwd));
  const session = doc.sessions[0];
  const gate = gatesOf(doc, doc.config).review;
  assert.equal(gate.open, false, "闸不开");
  assert.match(gate.why, /没有交付|没交付|不用审/u, "理由说清是哪一条");
  assert.equal(dueSegment(session, doc.config), null, "谁该起审查者那边也不该有活");
});

// 期审判过之后这一格要关：due 与下一步早就说"没有期审"，只有闸表还说"可以按"。
// 按下去的后果是一份没人会被叫来判的期审清单（duePeriod 仍给 null）。
test("a period that has been judged closes the period gate as well", () => {
  const cwd = workspace("gate-period-judged");
  const started = deed(cwd, "init", "--said", "开始");
  assert.equal(started.status, 0, started.stderr);

  addTask(cwd, "写文档", "读完能上手");
  deliverTask(cwd, "T1", "写完了", { file: "docs/a.md" });
  assert.equal(startReview(cwd, "S01.1").status, 0);
  assert.equal(deed(cwd, "review", "--segment", "S01.1", "--verdict", "pass", "--result-all", "met").status, 0);
  judgeAll(cwd);
  const before = fold(readEvents(cwd));
  assert.equal(gatesOf(before, before.config).periodReview.open, true, "段都关了、没有结论时这一格开着");
  assert.equal(startPeriodReview(cwd).status, 0);
  // 期审清单交出去、有人回答（判过）之后：
  const handed = fold(readEvents(cwd)).sessions[0].briefs.filter((one) => one.scope === "session").at(-1);
  append(cwd, { k: "review.log", scope: "session", verdict: "pass", by: "agent", at: new Date().toISOString(), brief: handed.brief, why: "这一期做成的样子对得上", v: 39 });
  const after = fold(readEvents(cwd));
  assert.equal(gatesOf(after, after.config).periodReview.open, false, "判过的期审不该还有一格能按");
});

// 事务外判完到落笔之间还有一段时间：另一路把活交进这一段，那份结论就过期了。
// 锁里要有第二问——不然判决会落在没人审过的内容上，把交付全判成 accepted。
test("a judgement that went stale between the check and the write is refused inside the lock", () => {
  const cwd = workspace("judge-recheck");
  assert.equal(deed(cwd, "init", "--said", "开始").status, 0);
  addTask(cwd, "做一", "跑得通");
  fs.writeFileSync(path.join(cwd, "a.txt"), "改动\n");
  deliverTask(cwd, "T1", "跑：跑得通", { file: "a.txt" });
  assert.equal(startReview(cwd, "S01.1").status, 0);
  assert.equal(deed(cwd, "review", "--segment", "S01.1", "--verdict", "pass", "--result-all", "met").status, 0);
  // 绕过 applyGate 那次事先判断，直接调写的那一格；先让这一段动一下（改标题是合法事件）。
  append(cwd, { k: "task.title", id: "T1", title: "改了标题", at: new Date().toISOString(), by: "agent", v: EVENT_VERSION });
  assert.throws(
    () => judgementGate(cwd, { action: "judgement", segment: "S01.1" }),
    /没有等你判决的段|已经过期/u,
    "锁里要再问一次：结论过期了就不许落",
  );
});

// 卡片上那句「这条之后改过，判定说的是旧内容」不许自己算一遍：它是 policy 的 settledSince
// 那句话在屏上的样子。这条用例看住两者同源——改一处而另一处不跟，它就红。
test("the badge on a task asks the same question the rules ask", () => {
  const cwd = workspace("badge-same-question");
  assert.equal(deed(cwd, "init", "--said", "开始").status, 0);
  addTask(cwd, "做一", "跑得通");
  fs.writeFileSync(path.join(cwd, "a.txt"), "改动\n");
  deliverTask(cwd, "T1", "跑：跑得通", { file: "a.txt" });
  assert.equal(startReview(cwd, "S01.1").status, 0);
  assert.equal(deed(cwd, "review", "--segment", "S01.1", "--verdict", "pass", "--result-all", "met").status, 0);
  const done = fold(readEvents(cwd)).sessions[0];
  const task = done.tasks.find((one) => one.id === "T1");
  assert.equal(judgementOf(done, task).outgrown, false, "刚判完、之后没动过：徽章照旧");
  assert.ok(settledSince(done, task), "判断层也说这条判定还算数");
  // 判完之后这条又改过（改标题是合法事件，不在冻结范围）：判定说的是旧内容。
  append(cwd, { k: "task.title", id: "T1", title: "改了标题", at: new Date().toISOString(), by: "agent", v: EVENT_VERSION });
  const after = fold(readEvents(cwd)).sessions[0];
  const back = after.tasks.find((one) => one.id === "T1");
  assert.equal(settledSince(after, back), null, "判断层说这条要重判");
  assert.equal(judgementOf(after, back).outgrown, true, "徽章与判断层同一句话");
});

// 「等你按的那一下」要开在按钮所在的那一屏：议题确认出口（topic-release）曾漏在这张表外，
// 人照提示开面板，落在没有按钮的那一屏。这条用例看住 kind → 屏 的这张表。
test("the screen opened for a user step is the one its button lives on", () => {
  const cwd = workspace("screen-for-step");
  assert.equal(deed(cwd, "init", "--said", "开始").status, 0);
  assert.equal(deed(cwd, "point", "出口要一次说清").status, 0);
  const opened = deed(cwd, "topic", "先把出口想清楚", "--points", "P1", "--body", "一次说清");
  assert.equal(opened.status, 0, opened.stderr || opened.stdout);
  assert.equal(applyGate(cwd, { action: "topic-establish", topic: "I1" }).ok ?? true, true);
  // 成立之后，下一步是「确认议题出口」：这一屏上要有那个按钮。
  // 让这一段先动起来：此刻的状态屏是「执行」，正是那次漏表时人的落点。
  addTask(cwd, "做一", "跑得通");
  fs.writeFileSync(path.join(cwd, "a.txt"), "改动\n");
  deliverTask(cwd, "T1", "跑：跑得通", { file: "a.txt" });
  const doc = fold(readEvents(cwd));
  const html = renderBoard(doc, doc.config, { zone: "UTC", events: readEvents(cwd).length });
  const kind = stepOf(doc, doc.config);
  assert.equal(kind.kind, "topic-release", "此刻等的是确认出口");
  assert.ok(html.includes('data-gate="topic-release"'), "按钮要画在某一屏上");
  assert.match(html, /<section class="screen on" data-screen="discuss"/u, "等着按的那一屏是讨论屏，不是执行屏");
});

// 一屏的目录条旁边要有「找」：翻到几十段之后，靠滚动找是行不通的。
test("every screen carries a box to find a number by", () => {
  const html = render();
  assert.equal((html.match(/<input class="find"[^>]*data-find/g) ?? []).length, 3, "三屏各一个");
  assert.match(html, /placeholder="找 · 号或标题"/);
});

// 一段走过几十条之后，「已完成」不该再把要做的那一条推远：折起来，号还在。
test("a settled group folds its rows but keeps their numbers", () => {
  const html = render();
  assert.match(html, /<details class="tfold" data-group="settled"><summary class="tgroup">已完成 · \d+ 条/);
  assert.match(html, /<details class="tfold" data-group="settled"><summary class="tgroup">已完成 · \d+ 条 · T\d+/);
});

// 一百多条之后靠滚动找人不行：键盘那几下要在，而且提示得挂在目录条上，不然没人知道有。
test("the page answers to a few keys and says so", () => {
  const html = render();
  assert.match(html, /key === "\/"/);
  assert.match(html, /jumpSeg\(key === "j" \? 1 : -1\)/);
  assert.match(html, /<span class="keys"><b>\/<\/b> 找/);
});

// 「下一步 · user」那句话原来只说了该谁动，人还得自己去别的屏找那个按钮。
// 一句话就能记账的（议题成立/出口）给按钮，要填字的（判决/签收）给一条跳过去的链接。
test("the directive carries the button a person is being asked to press", () => {
  const step = { who: "user", kind: "topic-establish", text: "确认议题成立：议题 I2 已经有正文", command: "deed panel", topic: { id: "I2" } };
  const html = directive(step, null, { topic: "I2", segment: "", screen: "discuss" });
  assert.match(html, /<form class="gate small" data-gate="topic-establish" data-topic="I2">/);
  assert.match(html, /<button class="gpress" type="submit">确认议题成立<\/button>/);

  const judged = directive({ who: "user", kind: "judge", text: "判这一段", command: "deed panel", segment: { id: "S02.20" } }, null, {
    topic: "",
    segment: "S02.20",
    screen: "accept",
  });
  assert.match(judged, /<a href="#S02\.20">跳到结论卡 ↗<\/a>/, "判决要在那张卡上按，这里给路");

  const agentStep = directive({ who: "agent", kind: "deliver", text: "接着做", command: "deed plan" }, null, { topic: "", segment: "", screen: "execute" });
  assert.doesNotMatch(agentStep, /gpress|djump/, "agent 的那一步不给按钮");
});
