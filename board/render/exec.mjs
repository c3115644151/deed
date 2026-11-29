// exec: 执行屏——把段按从新到旧排开，每段一张卡。
// 屏本身只管「有没有段、现在开着哪段」；段里的条目与审查在 segmentcard.mjs。

import { openSegment } from "../../core/policy/segment.mjs";

import { turnNumbers } from "../../core/facts/turns.mjs";

import { screenHead, screenNav } from "./parts.mjs";

import { segmentBlock } from "./segmentcard.mjs";

// 讨论屏里哪些锚点是真的：活着的要点、全部议题、每一轮人话。
// 被收编的要点不在活跃清单上，不给它造死链。
export function anchorSet(session) {
  const ids = new Set();
  for (const p of session?.points ?? []) if (!p.absorbedBy) ids.add(p.id);
  for (const t of session?.topics ?? []) ids.add(t.id);
  return { ids, turns: turnNumbers(session ?? { turns: [] }) };
}

const countOf = (segment) => {
  const done = (segment.tasks ?? []).length;
  return done ? done + " 条" : "";
};

export function executeScreen(session, config, zone, on, gates) {
  const segments = session ? session.segments : [];
  const open = session ? openSegment(session) : null;
  const tasks = session ? session.tasks : [];
  const todo = tasks.filter((task) => task.status === "todo").length;
  const anchors = anchorSet(session);
  return (
    '<section class="screen' + (on ? " on" : "") + '" data-screen="execute" id="screen-execute">' +
    screenHead("02", "执行", open ? "这一段开着 · " + open.id : "没有开着的段", (tasks.length - todo) + " / " + tasks.length + " 已交付") +
    screenNav(
      [...segments].reverse().map((one) => ({ id: one.id, screen: "execute", note: countOf(one) })),
      "段",
    ) +
    '<div class="segs">' +
    (segments.length
      ? [...segments].reverse().map((segment, index) => segmentBlock(session, segment, segments.length - index, config, zone, anchors, gates)).join("")
      : '<p class="quiet">清单是空的：还没有一条任务</p>') +
    "</div></section>"
  );
}
