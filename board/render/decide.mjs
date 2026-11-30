// decide: 讨论的四格——主线、已定、未定、已否。
// 屏上先看到「现在定到哪了」，再往下才是原文时间线：四格是状态，原文是时间序。
import { esc } from "./parts.mjs";

const aside = (one) =>
  '<div class="drow"><p class="dtext">' + esc(one.text) + "</p>" +
  '<p class="dwhy">凭什么 · ' + esc(one.why ?? "—") + "</p>" +
  '<p class="dcounter">反例 · ' + esc(one.counter ?? "—") + "</p></div>";

const rejectedRow = (one) =>
  '<div class="drow"><p class="dtext">' + esc(one.text) + "</p>" +
  '<p class="dwhy">为什么否 · ' + esc(one.why) + "</p>" +
  '<p class="dcounter">可再提 · ' + esc(one.revive) + "</p></div>";

// 主线：一句话，改写过就带着第几轮。
export const mainBlock = (session) => {
  const one = session?.main ?? null;
  return '<div class="mainline">' +
    '<span class="mlabel">主线</span>' +
    (one ? '<p class="mtext">' + esc(one.text) + '</p><span class="mmeta">第 ' + esc(one.round) + " 轮改写</span>"
      : '<p class="mtext quiet">还没写：deed decide "这件事要定成什么" --main</p>') +
    "</div>";
};

export const boxesBlock = (session) => {
  const decided = (session?.decided ?? []).filter((one) => one.overturnedAt === null);
  const overturned = (session?.decided ?? []).filter((one) => one.overturnedAt !== null);
  const opens = (session?.opens ?? []).filter((one) => one.resolvedAt === null);
  const rejects = session?.rejects ?? [];
  const box = (title, count, body, empty) =>
    '<div class="box"><h3 class="colh">' + title + ' · ' + count + "</h3>" + (count ? body : '<p class="quiet">' + empty + "</p>") + "</div>";
  return '<div class="boxes">' +
    box("已定", decided.length, decided.map((one) => aside(one)).join(""), "还没有定下来的事") +
    box("未定", opens.length, opens.map((one) => '<div class="drow"><p class="dtext">' + esc(one.id) + " " + esc(one.text) + '</p><p class="dwhy">卡在 · ' + esc(one.stuck) + "</p></div>").join(""), "没有还开着的题") +
    box("已否", rejects.length, rejects.map((one) => rejectedRow(one)).join(""), "还没有被否掉的方案") +
    (overturned.length ? box("推翻过的", overturned.length, overturned.map((one) => '<div class="drow"><p class="dtext">' + esc(one.text) + '</p><p class="dcounter">为什么推翻 · ' + esc(one.overturnedWhy) + "</p></div>").join(""), "") : "") +
    "</div>";
};

// 目录条：一格一项。
export const boxNips = (session) => {
  const items = [];
  if (session?.main) items.push({ id: "mainline", screen: "discuss", note: "主线" });
  const decided = (session?.decided ?? []).filter((one) => one.overturnedAt === null).length;
  const opens = (session?.opens ?? []).filter((one) => one.resolvedAt === null).length;
  const rejects = (session?.rejects ?? []).length;
  if (decided) items.push({ id: "box-decided", screen: "discuss", note: "已定 " + decided });
  if (opens) items.push({ id: "box-opens", screen: "discuss", note: "未定 " + opens });
  if (rejects) items.push({ id: "box-rejects", screen: "discuss", note: "已否 " + rejects });
  return items;
};
