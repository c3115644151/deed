// projects: 一个用户手上的多个 deed 工作区。这里只记「入口」，不记任何项目状态。
// 每个项目的真相仍然只在它自己的 .deed 里；hub 只是把它们列出来并转发请求。
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fold } from "../core/fold.mjs";
import { currentSession, phaseOf, statusOf } from "../core/mechanisms/executors/session.mjs";
import { readEvents } from "./store.mjs";

// hub 与面板是两个入口，默认号不能是同一个：面板一开，hub 就撞在自己的默认值上。
// 面板的默认在 lib/store.mjs 的 DEFAULT_CONFIG.board.port（7317）；hub 从这里取，只此一处。
export const HUB_DEFAULT_PORT = 7318;
const DEFAULT_PORT = HUB_DEFAULT_PORT;
const homeDir = () => path.resolve(process.env.DEED_HUB_HOME || path.join(os.homedir(), ".deed"));
const fileOf = () => path.join(homeDir(), "hub.json");

const blank = () => ({ port: DEFAULT_PORT, projects: [], runtime: null });

const cleaned = (one) => {
  const root = path.resolve(String(one?.root ?? ""));
  if (!one?.id || !root) return null;
  return { id: String(one.id), root, name: String(one.name || path.basename(root) || one.id) };
};

export function readHub() {
  try {
    const raw = JSON.parse(fs.readFileSync(fileOf(), "utf8"));
    const projects = (Array.isArray(raw?.projects) ? raw.projects : []).map(cleaned).filter(Boolean);
    return {
      port: Number.isInteger(raw?.port) && raw.port > 0 ? raw.port : DEFAULT_PORT,
      projects,
      runtime: raw?.runtime && Number.isInteger(raw.runtime.pid) ? raw.runtime : null,
    };
  } catch {
    return blank();
  }
}

export function writeHub(one) {
  const dir = homeDir();
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(fileOf(), JSON.stringify(one, null, 2) + "\n", "utf8");
}

// 每个登记过的项目还各有一格「这一份账本单独预览」的号（deed serve 用）。
// 入口若与它撞在同一个数上，两句话里出现同一个号，读的人分不清哪一层是哪一层。
export const previewPorts = () =>
  new Set(
    readHub().projects.flatMap((one) => {
      try {
        const config = JSON.parse(fs.readFileSync(path.join(one.root, ".deed", "config.json"), "utf8"));
        const port = Number(config?.board?.port);
        return Number.isInteger(port) && port > 0 ? [port] : [];
      } catch {
        return [];
      }
    }),
  );

export const hubPort = () => {
  const env = Number(process.env.DEED_HUB_PORT);
  if (Number.isInteger(env) && env > 0) return env;
  return readHub().port;
};

export const projectId = (root) => {
  const abs = path.resolve(root);
  const base = path.basename(abs) || "project";
  const slug = base.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, "").slice(0, 24) || "project";
  return slug + "-" + crypto.createHash("sha1").update(abs).digest("hex").slice(0, 8);
};

export function registerProject(root, name = null) {
  const abs = path.resolve(root);
  if (!fs.existsSync(path.join(abs, ".deed", "config.json")))
    throw new Error("这个目录还没接 deed：" + abs + "（先 deed init）");
  const hub = readHub();
  let one = hub.projects.find((project) => project.root === abs);
  if (!one) {
    one = { id: projectId(abs), root: abs, name: name || path.basename(abs) || projectId(abs) };
    hub.projects.push(one);
  } else if (name) {
    one.name = name;
  }
  writeHub(hub);
  return one;
}

export function removeProject(id) {
  const hub = readHub();
  const before = hub.projects.length;
  hub.projects = hub.projects.filter((one) => one.id !== id);
  if (hub.projects.length === before) return false;
  writeHub(hub);
  return true;
}

export const resolveProject = (id) => readHub().projects.find((one) => one.id === id) ?? null;

export function setHubPort(port) {
  const hub = readHub();
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error("端口要写成 0–65535 的整数：" + port);
  hub.port = port;
  writeHub(hub);
  return hub;
}

export function recordRuntime(runtime) {
  const hub = readHub();
  hub.runtime = runtime && Number.isInteger(runtime.pid) ? runtime : null;
  writeHub(hub);
}

export function clearRuntime(pid = null) {
  const hub = readHub();
  if (pid !== null && hub.runtime?.pid !== pid) return;
  hub.runtime = null;
  writeHub(hub);
}

// 一个项目现在是什么样：只读它的 .deed；读不动就带着 error 回去，不让整个 hub 消失。
export function projectSummary(entry) {
  const root = path.resolve(entry.root);
  const base = { id: entry.id, name: entry.name, root };
  if (!fs.existsSync(path.join(root, ".deed", "config.json")))
    return { ...base, missing: true, status: "missing", phase: "missing", session: null, segments: 0, tasks: 0, done: 0, lastEvent: null, error: null };
  try {
    const events = readEvents(root);
    const doc = fold(events);
    const session = currentSession(doc);
    const tasks = session?.tasks ?? [];
    return {
      ...base,
      missing: false,
      status: session ? statusOf(session) : "idle",
      phase: session ? phaseOf(session) : "idle",
      session: session?.id ?? null,
      segments: session?.segments?.length ?? 0,
      tasks: tasks.length,
      done: tasks.filter((one) => one.status === "done" || one.status === "accepted").length,
      lastEvent: events.at(-1)?.at ?? null,
      error: null,
    };
  } catch (error) {
    return { ...base, missing: false, status: "broken", phase: "broken", session: null, segments: 0, tasks: 0, done: 0, lastEvent: null, error: String(error.message ?? error) };
  }
}

export const summaries = () => readHub().projects.map(projectSummary);
