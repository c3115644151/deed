// lib/map.mjs：从代码里读出「这份代码由哪些文件组成、每个文件回答什么」。
//
// 地图不是手抄的表：每个源文件的首行注释就是它对这一行的回答，这里只负责扫出来、排成表。
// 谁生成、生成到哪由调用方决定（deed map 写进 .deed/map.md）；这里不读账本、不看时钟。
import fs from "node:fs";
import path from "node:path";

// 这些目录里的东西不是「这个项目的代码」：依赖、版本库、deed 自己的临时件、构建产物。
// 分两张表：依赖与临时件**任何深度**都不算代码；构建产物只在顶层不算——
// 一个叫 run/ 的目录在项目根是 Gradle 的产物，在 `cli/submit/run/` 却是真代码，
// 按名字一刀切会把后者从地图上抹掉（`deed check --all` 于是报「不在地图上」，而它就在那儿）。
export const SKIP = new Set(["node_modules", ".git", ".deed", ".tmp", ".shots", ".work", ".archify"]);
export const SKIP_TOP = new Set(["dist", "build", "out", "coverage", "run", "gradle", "versions", "target", "vendor"]);

// 认作「源文件」的扩展名：数进来才会要求它在地图上。文档、配置、资源不在其列。
export const SOURCE = /\.(?:mjs|cjs|js|jsx|ts|tsx|java|kt|py|go|rs|lua)$/u;

// 首句：文件的第一个非空行。是注释就取它（去掉 // 与块注释的装饰），不是就返回 null——
// 「这个文件没有首句」本身是一条要说出来的事实，不能拿文件名冒充。
export function firstClaim(text) {
  for (const raw of String(text).split(/\r?\n/u)) {
    const line = raw.trim();
    if (!line) continue;
    // 块注释的续行以 * 开头（` * 这一句`），它和 `/**` 是同一段注释的两行。
    const isComment = line.startsWith("//") || line.startsWith("/*") || line.startsWith("*") || line.startsWith("#") || line.startsWith("--");
    if (!isComment) return null;
    const bare = line
      .replace(/^\/\*+/u, "")
      .replace(/^\*+/u, "")
      .replace(/^\/\//u, "")
      .replace(/^#+/u, "")
      .replace(/^--+/u, "")
      .replace(/\*\/$/u, "")
      .trim();
    // `/**` 这一行去掉装饰后是空的：块注释的正文在下一行，接着往下读。
    if (bare) return bare.slice(0, 160);
    continue;
  }
  return null;
}

export function mapOf(root) {
  const out = [];
  const walk = (at, top = false) => {
    let entries = [];
    try {
      entries = fs.readdirSync(at, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (SKIP.has(entry.name)) continue;
      if (top && SKIP_TOP.has(entry.name)) continue;
      const full = path.join(at, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!SOURCE.test(entry.name)) continue;
      const file = path.relative(root, full).replace(/\\/gu, "/");
      let text = "";
      try {
        text = fs.readFileSync(full, "utf8");
      } catch {
        continue;
      }
      out.push({ file, claim: firstClaim(text) });
    }
  };
  // 顶层这一次带上 top：构建产物的名字只在这一层算数。
  walk(root, true);
  out.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
  return out;
}

export const renderMap = (entries) =>
  [
    "# 这份代码由哪些文件组成",
    "",
    "每一行由文件自己的首行注释生成（deed map --write）。改文件时改那句注释，地图跟着变。",
    "有文件没有首句的，在下面标出来——地图上不写它回答什么，读的人就得自己读一遍。",
    "",
    "| 文件 | 它回答什么 |",
    "| --- | --- |",
    ...entries.map((one) => "| `" + one.file + "` | " + (one.claim ?? "（没有首句：补一句它回答什么）") + " |"),
    "",
  ].join("\n");
