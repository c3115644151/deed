// scripts/deploy.mjs: 把这份源码装成机器上那一份「使用层」的 deed。
//
// 为什么要有它：这个仓库自己被 deed 管着，而它同时又是 deed 的源码。工具必须是一份
// 复制件（npm i -g 打包件），不能指回工作树；换代只发生在一次交付收尾那一刻。
// 这里只做三件机械的事：打包、装、写一张对账单。判断不在这个文件里。
//
//   node scripts/deploy.mjs           打包 + 安装 + 对账一次
//   node scripts/deploy.mjs --check   只对账：装的是哪一版、哪条提交，工作树在哪、是否不同步

import fs from "node:fs";
import path from "node:path";
import { launchSync } from "../lib/proc.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version;
// 外部命令只走 lib/proc.mjs：Windows 上不传 windowsHide，这里每一条都会闪一次黑窗。
const sh = (command, options = {}) => {
  const run = launchSync(command, [], { cwd: ROOT, encoding: "utf8", shell: true, ...options });
  if (run.status !== 0) throw new Error(command + " 失败：" + String(run.stderr ?? "").trim());
  return String(run.stdout ?? "");
};

// 装到哪一份：跟着实际敲的 deed 走，不跟着 npm 自己的全局根走。
// 这台机器上 PATH 先命中 D:\nvm4w\nodejs\deed.ps1，而 npm prefix -g 是
// C:\Users\...\npm；按后者装，deploy 说成功，实际命令还是旧的那份。
// Windows 的 shim 与包同在 <prefix>\node_modules\deed；其它平台继续用 npm 的全局根。
const commandDir = () => {
  if (process.platform !== "win32") return null;
  try {
    const found = sh("where deed").split(/\r?\n/u).map((line) => line.trim()).find(Boolean);
    return found ? path.dirname(found) : null;
  } catch {
    return null;
  }
};
const PREFIX = commandDir() ?? sh("npm prefix -g").trim();
const INSTALLED = path.join(PREFIX, "node_modules", "deed");
const STAMP = path.join(PREFIX, ".deed-deploy", "stamp.json");

const say = (line) => console.log(line);
const sha = () => sh("git rev-parse --short HEAD").trim();
const dirty = () => sh("git status --porcelain").trim() !== "";

const kindOf = () => {
  if (!fs.existsSync(INSTALLED)) return "没有装";
  return fs.lstatSync(INSTALLED).isSymbolicLink() ? "link" : "copy";
};

const versionOf = (dir) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")).version;
  } catch {
    return null;
  }
};

const readStamp = () => {
  try {
    return JSON.parse(fs.readFileSync(STAMP, "utf8"));
  } catch {
    return null;
  }
};

const check = () => {
  const stamp = readStamp();
  const installed = versionOf(INSTALLED);
  const here = sha();
  const nowDirty = dirty();
  say("装的  " + (installed ?? "（没有）") + (stamp ? " · 来自 " + stamp.sha + (stamp.dirty ? "（打包时有未提交的改动）" : "") : " · 没有对账单"));
  if (stamp?.worktree?.length > 0) {
    say("  那次打包的工作树 · " + stamp.worktree.length + " 个文件：" + stamp.worktree.slice(0, 5).map((one) => one.replace(/^..\s/u, "")).join("、") + (stamp.worktree.length > 5 ? " …" : ""));
  }
  say("源码  " + VERSION + " · 在 " + here + (nowDirty ? "（有未提交的改动）" : ""));
  say("安装目录  " + INSTALLED + " · " + kindOf());
  const wrong = [];
  if (kindOf() !== "copy") wrong.push("装的不是复制件：" + kindOf());
  if (!stamp) wrong.push("没有对账单：这一份不是 deploy 装的");
  else {
    if (installed !== stamp.version) wrong.push("装的版本与对账单不一致");
    if (installed !== VERSION) wrong.push("装的是 " + installed + "，源码是 " + VERSION);
    if (stamp.sha !== here) wrong.push("装的那条提交是 " + stamp.sha + "，工作树在 " + here);
  }
  if (wrong.length === 0) {
    say("同步  ✓ 现在跑的就是这份源码");
    return 0;
  }
  for (const one of wrong) say("不同步  ✗ " + one);
  say("要换过去：npm run deploy");
  return 1;
};

const deploy = () => {
  if (kindOf() === "link") {
    say("装的那一份是软链（指回工作树）：先 npm uninstall -g deed，再 deploy");
    return 1;
  }
  const dir = path.join(ROOT, ".tmp", "deploy");
  fs.mkdirSync(dir, { recursive: true });
  const packed = sh("npm pack --pack-destination " + JSON.stringify(dir)).trim().split(/\r?\n/u).pop();
  const tarball = path.join(dir, packed);
  // `where deed` 找到的是真正被敲的那份 shim，它不一定与 npm 的全局 prefix 同一棵树。
  // 安装必须落回 shim 所在的 prefix，否则命令仍跑旧包，而 npm 把新包装到别处。
  sh("npm i -g --prefix " + JSON.stringify(PREFIX) + " " + JSON.stringify(tarball));
  // dirty 只说「有没有」，说不清「是哪几个」：打包那一刻的工作树摘要一起记下来，
  // 装完之后还能复原「这份里包含哪些未提交的改动」。
  const record = {
    version: VERSION,
    sha: sha(),
    dirty: dirty(),
    worktree: dirty() ? sh("git status --porcelain").trim().split(/\r?\n/u).filter(Boolean).slice(0, 40) : [],
    at: new Date().toISOString(),
    tarball: packed,
  };
  fs.mkdirSync(path.dirname(STAMP), { recursive: true });
  fs.writeFileSync(STAMP, JSON.stringify(record, null, 2) + "\n", "utf8");
  const installed = versionOf(INSTALLED);
  say("装好  " + (installed ?? "?") + " · 来自 " + record.sha + (record.dirty ? "（有未提交的改动）" : "") + " · 安装目录 " + kindOf());
  if (record.worktree.length > 0) {
    say("  打包时的工作树 · " + record.worktree.length + " 个文件");
    for (const one of record.worktree.slice(0, 8)) say("    " + one);
    if (record.worktree.length > 8) say("    …共 " + record.worktree.length + " 个，完整清单在 " + STAMP);
  }
  if (installed !== VERSION) {
    say("不对：装出来的版本是 " + installed + "，源码是 " + VERSION);
    return 1;
  }
  return 0;
};

process.exit(process.argv.includes("--check") ? check() : deploy());
