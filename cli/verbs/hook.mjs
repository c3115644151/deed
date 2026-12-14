// hook：把体检挂到 git 的提交前门上（deed hook / deed hook install [--all] / deed hook uninstall）。
//
// 门的内容只有一句：exec <node> <deed.mjs> check --gate [--all]。用装的那一刻的绝对路径——
// 换到别的 shell、别的 PATH 都一样跑；带自己的标记行（# deed gate），只认自己写的那一份。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { launchSync } from "../../lib/proc.mjs";
import { ROOT, fail, guard, parse } from "../session.mjs";

const MARK = "# deed gate";
const shPath = (one) => one.split(path.sep).join("/");

// git 认的是它自己说的 hooks 目录（.git 可能是文件：worktree / 子模块）。
const hooksDir = () => {
  const one = launchSync("git", ["-C", ROOT, "rev-parse", "--git-path", "hooks"], { encoding: "utf8" });
  if (one.status !== 0) fail("这个工作区不是 git 仓库：提交门挂在 .git/hooks 上，进仓库里再装");
  return path.resolve(ROOT, one.stdout.trim());
};

const hookFile = () => path.join(hooksDir(), "pre-commit");
const ours = (file) => {
  try {
    return fs.readFileSync(file, "utf8").includes(MARK);
  } catch {
    return false;
  }
};

// 那一段 sh：gate 是 node 与 deed.mjs 的绝对路径，--all 让它在 deed 自己的仓库里也判 13 条。
const script = (all) => {
  const node = shPath(process.execPath);
  const cli = shPath(fileURLToPath(new URL("../deed.mjs", import.meta.url)));
  return [
    "#!/bin/sh",
    MARK + " · 由 deed hook install 写入；体检红项会拦住这次提交。",
    "# 只放过这一次：git commit --no-verify；不要了就 deed hook uninstall。",
    "exec \"" + node + "\" \"" + cli + "\" check --gate" + (all ? " --all" : ""),
    "",
  ].join("\n");
};

const status = () => {
  const file = hookFile();
  if (!fs.existsSync(file)) {
    console.log("提交门 · 没装：deed hook install（提交前跑一次 deed check --gate，红项拦住提交）");
    return;
  }
  if (!ours(file)) {
    console.log("提交门 · 有一个别人的 pre-commit（" + file + "）：deed 没有覆盖它；要换成 deed 的门：deed hook install --force");
    return;
  }
  const line = fs.readFileSync(file, "utf8").split("\n").find((one) => one.startsWith("exec")) ?? "";
  console.log("提交门 · 已装 · " + file + "\n  它跑：" + line + "\n  只放过这一次：git commit --no-verify");
};

const install = (flags) => {
  const file = hookFile();
  const exists = fs.existsSync(file);
  if (exists && !ours(file)) {
    if (!flags.force) fail("已经有一个别人的 pre-commit（" + file + "）：deed 不覆盖它。要换成 deed 的门加 --force（旧的那份备成 pre-commit.deed-bak）");
    fs.copyFileSync(file, file + ".deed-bak");
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, script(Boolean(flags.all)), { mode: 0o755 });
  fs.chmodSync(file, 0o755);
  console.log("提交门 · 已装 · " + file + " · 跑 deed check --gate" + (flags.all ? " --all" : ""));
  console.log("  只放过这一次：git commit --no-verify");
};

const uninstall = () => {
  const file = hookFile();
  if (!fs.existsSync(file)) {
    console.log("提交门 · 没装，没什么可删");
    return;
  }
  if (!ours(file)) fail("" + file + " 不是 deed 写的（没有 " + MARK + " 那一行）：没有删它");
  fs.rmSync(file, { force: true });
  console.log("提交门 · 已删 · " + file);
};

const ROWS = { install: (flags) => install(flags), uninstall: () => uninstall(), "": () => status() };

export default function hook(argv) {
  const { flags, words } = parse(argv, "hook");
  guard(() => {
    const what = String(words[0] ?? "").trim();
    const row = ROWS[what];
    if (!row) fail("没有这个动作：hook " + what + " —— 能用的是 install / uninstall（不带动作看装没装）");
    row(flags);
  });
}