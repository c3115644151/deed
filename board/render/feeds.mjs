// discuss 屏里那两条长列表与它们的一行：时间线、要点，以及「一轮说成一段话」。
// 提出来只为让屏本身留在 discuss.mjs 里（它已经装满判断了）。
import { esc, when } from "./parts.mjs";

// 一轮就是一段话：默认只露两行，想看全文点开。以前只有超过 240 字的才折，
// 于是「滚动找东西」占了读这一屏的大半时间。
const SHORT = 96;

export function turnLine(who, at, text, anchor, zone) {
  const long = text.length > SHORT;
  const head = text.slice(0, SHORT).replace(/\s+$/u, "");
  return (
    '<li class="turn ' + who + '"' + (anchor ? ' id="' + esc(anchor) + '"' : "") + ">" +
    '<span class="tclock">' + when(at, zone) + "</span>" +
    '<span class="twho">' + (who === "user" ? "你" : "我") + "</span>" +
    (long
      ? '<details class="tsaid"><summary>' + esc(head) + "…</summary>" +
        '<p class="tfull">' + esc(text) + "</p></details>"
      : '<p class="tsaid">' + esc(text) + "</p>") +
    "</li>"
  );
}

export function turnsBlock(timeline, row, recent) {
  if (timeline.length === 0) return '<p class="quiet">还没有轮次</p>';
  const older = timeline.slice(0, Math.max(0, timeline.length - recent));
  const live = timeline.slice(Math.max(0, timeline.length - recent));
  return (
    '<ol class="turns">' + [...live].reverse().map(row).join("") + "</ol>" +
    (older.length
      ? '<details class="more"><summary>更早的 ' + older.length + " 条（点开看）</summary>" +
        '<ol class="turns old">' + [...older].reverse().map(row).join("") + "</ol></details>"
      : "")
  );
}

export function pointBlock(livePoints, clueRow, recent) {
  if (livePoints.length === 0) return '<p class="quiet">没有还散着的要点</p>';
  const older = [...livePoints].slice(recent);
  return (
    '<ul class="qlist">' + [...livePoints].slice(0, recent).map(clueRow).join("") + "</ul>" +
    (older.length
      ? '<details class="more"><summary>更早的 ' + older.length + " 条要点</summary>" +
        '<ul class="qlist">' + older.map(clueRow).join("") + "</ul></details>"
      : "")
  );
}
