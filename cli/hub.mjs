// cli/hub：一个端口的项目入口。管理进程的那几件事与 cli/panel 同形，
// 但记录是按用户而不是按工作区：一个 hub 可以承载多个 .deed。
import path from "node:path";
import { launch } from "../lib/proc.mjs";
import { clearRuntime, hubPort, readHub, setHubPort } from "../lib/projects.mjs";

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

export async function hubNow() {
  const hub = readHub();
  const port = hubPort();
  const who = await askHub(port);
  if (!who) return { running: false, port };
  if (who.hub !== true) return { running: false, port, blocked: { port, why: "端口 " + port + " 上坐着项目面板，不是 hub（先 deed panel --stop，或换端口 deed hub --port " + (port + 1) + "）" } };
  return { running: true, port, pid: who.pid, projects: who.projects ?? [] };
}

const waitFor = async (ms) => {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const now = await hubNow();
    if (now.running) return now;
    await sleep(80);
  }
  return null;
};

export async function startHub(port = null) {
  const before = readHub();
  if (port !== null && port !== before.port && before.runtime?.pid) {
    const old = await askHub(before.port);
    if (old?.hub) return { running: false, port: before.port, blocked: { port: before.port, why: "hub 已经在端口 " + before.port + " 上跑着；先 deed hub --stop，或 deed hub --restart --port " + port } };
  }
  if (port !== null) setHubPort(port);
  const asked = hubPort();
  const now = await hubNow();
  if (now.running) return now;
  if (now.blocked) return { ...now, started: false };
  const child = launch(process.execPath, [entry, "hub", "--serve", "--port", String(asked)], {
    cwd: process.cwd(),
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  });
  child.unref();
  const one = await waitFor(8000);
  if (one) return { ...one, started: true };
  return { running: false, port: asked, blocked: { port: asked, why: "hub 没有在这个端口上站起来" } };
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
