// cli/hub：一个端口的项目入口。管理进程的那几件事与 cli/panel 同形，
// 但记录是按用户而不是按工作区：一个 hub 可以承载多个 .deed。
import path from "node:path";
import { launch } from "../lib/proc.mjs";
import { canBind } from "./panel.mjs";
import { HUB_DEFAULT_PORT, clearRuntime, hubPort, previewPorts, readHub, setHubPort } from "../lib/projects.mjs";

const entry = path.join(import.meta.dirname, "deed.mjs");
const sleep = (ms) => new Promise((one) => setTimeout(one, ms));

export async function askHub(port, timeout = 600) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch("http://127.0.0.1:" + port + "/__deed", { signal: controller.signal });
    if (!res.ok) return null;
    const one = await res.json();
    return one && one.deed === true ? one : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// 这个号上回答的是谁：hub 认自己（hub:true），面板只带 deed:true 与它自己的工作区。
// 一个号只放一条入口，所以这里只回答「谁在这儿」，不说该怎么办。
const panelSits = (port) => ({
  running: false,
  port,
  blocked: {
    port,
    why: "端口 " + port + " 上是一个工作区的面板，不是 hub；hub 用 deed hub --port <号> 换一个号（默认 " + HUB_DEFAULT_PORT + "）",
  },
});

export async function atPort(port) {
  const who = await askHub(port);
  if (!who) return { running: false, port };
  if (who.hub !== true) return panelSits(port);
  return { running: true, port, pid: who.pid, projects: who.projects ?? [] };
}

export const hubNow = () => atPort(hubPort());

// 入口自己的号：从默认号往上找第一个既不是谁的预览号、又真的能占的。
const freePort = async (taken) => {
  let one = HUB_DEFAULT_PORT;
  while (taken.has(one) || !(await canBind(one))) one += 1;
  return one;
};

const waitFor = async (port, ms) => {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const now = await atPort(port);
    if (now.running) return now;
    await sleep(80);
  }
  return null;
};

// 起一个 hub。号的来历有两处：命令上写的，与 hub.json 里记着的。
// 记着的那个号被面板占了，就从默认号重来一次——那个号只是一句偏好，不是项目的身份；
// 而命令上写死的号不让：那是使用者点的名。站不起来的号一律不写进 hub.json，
// 换号试错不该把默认入口改成一条死路。
export async function startHub(port = null) {
  const before = readHub();
  if (port !== null && port !== before.port && before.runtime?.pid) {
    const old = await askHub(before.port);
    if (old?.hub) return { running: false, port: before.port, blocked: { port: before.port, why: "hub 已经在端口 " + before.port + " 上跑着；先 deed hub --stop，或 deed hub --restart --port " + port } };
  }
  // 号的三处来历：命令上写的、环境给的（DEED_HUB_PORT，用例与多环境用）、名单里记着的。
  // 从前这里只读名单，`DEED_HUB_PORT` 定的号只有 atPort/hubNow 认——两处各读一半，
  // 用例就会起在 7318 上而不是它自己挑的那一格。
  let asked = port ?? hubPort();
  let moved = null;
  // 入口号撞上某个项目的预览号（deed serve 那一格）：那个号是「这一份账本单独预览」的，
  // 入口让开一格并说出来——两个号混在一个数上，读屏的人分不清哪句话说的是哪一层。
  const preview = previewPorts();
  if (port === null && preview.has(asked)) {
    moved = asked;
    asked = await freePort(preview);
  }
  const live = await atPort(asked);
  if (live.running) return live;
  if (moved === null && live.blocked && port === null && asked !== HUB_DEFAULT_PORT) {
    moved = asked;
    asked = HUB_DEFAULT_PORT;
  }
  const room = moved === null ? live : await atPort(asked);
  if (room.running) return { ...room, started: false, movedFrom: moved };
  if (room.blocked) return { ...room, started: false };
  // 没人应答，也可能有别的程序听着这个号：先问它能不能占。
  if (!(await canBind(asked)))
    return { running: false, port: asked, blocked: { port: asked, why: "端口 " + asked + " 被别的程序占着，拉不起 hub；换一个号：deed hub --port " + (asked + 1) } };
  const child = launch(process.execPath, [entry, "hub", "--serve", "--port", String(asked)], {
    cwd: process.cwd(),
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  });
  child.unref();
  const one = await waitFor(asked, 8000);
  if (!one) return { running: false, port: asked, blocked: { port: asked, why: "hub 没有在这个端口上站起来" } };
  if (asked !== before.port) setHubPort(asked);
  return { ...one, started: true, movedFrom: moved };
}

export async function stopHub() {
  const hub = readHub();
  const port = hubPort();
  const runtime = hub.runtime;
  if (!runtime?.pid) {
    const who = await askHub(port);
    if (!who?.hub) return { stopped: false, port };
  }
  try {
    const res = await fetch("http://127.0.0.1:" + port + "/__deed/retire", {
      method: "POST",
      headers: { "content-type": "application/json" },
    });
    if (!res.ok) throw new Error("让位失败");
  } catch {}
  if (runtime?.pid) {
    try { process.kill(runtime.pid); } catch {}
  }
  clearRuntime(runtime?.pid ?? null);
  return { stopped: true, pid: runtime?.pid ?? null, port };
}

export async function restartHub(port = null) {
  await stopHub();
  await sleep(500);
  return startHub(port);
}
