// board/render/hub：一个端口的项目入口。它只列入口与各项目的最新状态，
// 不把任何项目的事实复制进另一份状态；点进去仍然是那个工作区自己的 board。
import { esc, when } from "./parts.mjs";
// 默认号只有一个来源：hub 与面板各占一号这件事，在 lib/projects.mjs 里说一次。
import { HUB_DEFAULT_PORT } from "../../lib/projects.mjs";

const STATUS = {
  active: "进行中",
  awaiting: "等签收",
  archived: "已归档",
  idle: "空闲",
  missing: "目录不在了",
  broken: "账本读不动",
};

const PHASE = {
  discuss: "讨论",
  execute: "执行",
  accept: "验收",
  archived: "归档",
  idle: "空闲",
  missing: "目录不在了",
  broken: "账本读不动",
};

const projectCard = (one) => {
  // 等签收的项目：入口这一步就该落到「全部档案」，别让人先在总览里找一遍、
  // 再从档案页找签收。链接仍是这个工作区自己的 board，只是带上那一屏的 hash。
  const awaiting = one.status === "awaiting";
  const home = "/p/" + encodeURIComponent(one.id) + "/";
  const href = awaiting ? home + "#/p/" + encodeURIComponent(one.id) + "/dossiers" : home;
  return (
    '<article class="project" data-status="' + esc(one.status) + '">' +
    '<div class="ptop"><a class="pname" href="' + href + '">' + esc(one.name) + "</a>" +
    '<span class="pid">' + esc(one.id) + "</span></div>" +
    '<div class="pmeta">' +
    '<span class="pstat">' + esc(STATUS[one.status] ?? one.status) + "</span>" +
    '<span class="pphase">' + esc(PHASE[one.phase] ?? one.phase) + "</span>" +
    (one.session ? '<span class="psession">' + esc(one.session) + "</span>" : "") +
    '<span class="plast">' + (one.lastEvent ? when(one.lastEvent) : "还没有活动") + "</span>" +
    "</div>" +
    '<div class="pcounts">' +
    (one.missing ? "" : "<span>" + one.segments + " 段</span><span>" + one.done + " / " + one.tasks + " 条已交付</span>") +
    (one.error ? '<span class="perror">' + esc(one.error) + "</span>" : "") +
    "</div>" +
    '<div class="pfoot"><code>' + esc(one.root) + "</code>" +
    '<span class="pgo"><a href="' + href + '">' + (awaiting ? "去签收 ↗" : "进入项目 ↗") + "</a></span></div>" +
    "</article>"
  );
};

export function renderHub(rows, { port = HUB_DEFAULT_PORT } = {}) {
  const cards = rows.length ? rows.map(projectCard).join("") : '<p class="empty">还没有登记项目。在项目根目录运行 <code>deed hub</code>，或运行 <code>deed projects add ~/work/x</code>。</p>';
  return (
    '<!doctype html>\n<html lang="zh-CN" data-theme="dark">\n<head>\n<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    "<title>deed · 项目</title>\n" +
    "<style>" +
    ":root{color-scheme:dark}body{margin:0;background:#161514;color:#e7e1d8;font:15px/1.7 system-ui,-apple-system,Segoe UI,sans-serif}" +
    ".wrap{max-width:70rem;margin:0 auto;padding:2rem 1.5rem 4rem}h1{font-size:1.25rem;margin:0 0 .4rem}" +
    ".sub{color:#8f8678;margin:0 0 1.5rem}.projects{display:grid;grid-template-columns:repeat(auto-fit,minmax(20rem,1fr));gap:.8rem}" +
    ".project{border:1px solid #37312a;background:#1d1b18;padding:.9rem 1rem;border-radius:4px}" +
    ".ptop{display:flex;align-items:baseline;gap:.6rem}.pname{color:#f1d9b0;text-decoration:none;font-weight:600;font-size:1.05rem}" +
    ".pid{color:#776e61;font-size:.75rem}.pmeta{display:flex;gap:.6rem;flex-wrap:wrap;color:#a99f90;font-size:.8rem;margin:.35rem 0}" +
    ".pstat{color:#9ad3a0}.pphase{color:#c9b88b}.pcounts{display:flex;gap:.7rem;color:#8f8678;font-size:.8rem;min-height:1.2rem}" +
    ".perror{color:#e09a9a}.pfoot{display:flex;justify-content:space-between;gap:1rem;border-top:1px solid #2d2924;margin-top:.7rem;padding-top:.5rem;color:#776e61;font-size:.75rem}" +
    "code{font:12px/1.5 ui-monospace,Consolas,monospace;word-break:break-all}.pfoot code{color:#8f8678}.pgo a{color:#d7b97d;text-decoration:none;white-space:nowrap}" +
    ".empty{border:1px dashed #37312a;padding:1.2rem;color:#a99f90}.tools{color:#776e61;font-size:.8rem;margin-top:1.4rem}" +
    "a:hover{text-decoration:underline}@media(max-width:600px){.wrap{padding:1.2rem 1rem 3rem}.projects{grid-template-columns:1fr}}" +
    "</style>\n</head>\n<body>\n<div class=\"wrap\">\n" +
    "<h1>deed · 项目</h1>\n<p class=\"sub\">一个端口，多个工作区。每个项目仍然只读自己的 <code>.deed</code>。</p>\n" +
    '<div class="projects">' + cards + "</div>\n" +
    '<p class="tools">入口 · http://127.0.0.1:' + esc(port) + "/ · <a href=\"/projects\">JSON</a> · <code>deed projects add &lt;path&gt;</code></p>\n" +
    "</div>\n</body>\n</html>\n"
  );
}
