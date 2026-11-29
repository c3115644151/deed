// topics: 议题卡——一条议题现在在哪一步、来自哪几轮的要点、下一步按哪个按钮。
// 讨论屏的侧栏与它里面的「第 N 轮」直链都从这里来。

import { hasBody } from "../../core/policy/step/topics.mjs";
import { esc } from "./parts.mjs";

// 折起时露出来的那一行：断在句号或分号上，别把「(cli/submit/prologue.mjs」切成半个词。
const headline = (text) => {
  const one = String(text);
  const cut = one.slice(0, 110);
  const at = Math.max(cut.lastIndexOf("。"), cut.lastIndexOf("；"), cut.lastIndexOf("\n"));
  return at > 40 ? one.slice(0, at) : cut;
};

// 议题卡上的「第 N 轮」指向讨论屏那一条原文（#turn-N）。N 是记要点时
// 算出来的轮号（point.round），不是从正文里猜的；老账本没记轮号的只显示文字。
export function pointLinks(topic, points, size) {
  const seen = new Set();
  const links = [];
  for (const id of topic.points ?? []) {
    const p = points.find((one) => one.id === id);
    const n = p?.round;
    if (!Number.isInteger(n) || n < 1 || n > size || seen.has(n)) continue;
    seen.add(n);
    links.push('<a class="tlink" href="#turn-' + n + '">第 ' + n + ' 轮</a>');
  }
  return links.length ? '<p class="qlinks">来自 · ' + links.join(" · ") + "</p>" : "";
}

// 议题卡：一条议题的字面。原来写在 discussScreen 的 map 里，提出来只为让屏本身留在
// 讨论屏那个文件里；参数就是它当时看见的那三个值。
export function topicCard(t, points, size, gates) {
  const WORD = { draft: "确认成立", established: "确认出口", released: "已锁定" };
  // 草稿没有正文时这一下按不动（面板闸会拒）：不画按钮，改说清还差什么。
  // 两下都由闸表说：这里不再自己判"有没有正文""该不该亮"。
  const establish = gates?.topicEstablish;
  const release = gates?.topicRelease;
  const gate =
    t.state === "draft" && establish?.open && establish.topic === t.id ? "topic-establish"
      : t.state === "established" && release?.open && release.topic === t.id ? "topic-release"
        : null;
  return (
    '<li class="qa" id="' + esc(t.id) + '" data-state="' + esc(t.state) + '" data-q="' + esc((t.id + " " + t.title).toLowerCase()) + '">' +
    '<div class="qhead"><span class="aid">' + esc(t.id) + "</span>" +
    '<span class="qstate">' + WORD[t.state] + "</span>" +
    '<span class="qmeta">' + t.points.length + " 条要点</span></div>" +
    '<p class="atext">' + esc(t.title) + "</p>" +
    (t.body
      ? (String(t.body).length > 120
        ? '<details class="body"><summary>' + esc(headline(t.body)) + "…</summary>" +
          '<p class="qdone">' + esc(t.body) + "</p></details>"
        : '<p class="qdone">' + esc(t.body) + "</p>")
      : '<p class="quiet">还没有正文</p>') +
    pointLinks(t, points, size) +
    (t.state === "draft" && !hasBody(t)
      ? '<p class="quiet">还没有正文：deed topic ' + esc(t.id) + ' --body "把要点统合成的一段话"</p>'
      : gate
      ? '<form class="gate small" data-gate="' + gate + '" data-topic="' + esc(t.id) + '">' +
        '<button class="gpress" type="submit">' + WORD[t.state] + " " + esc(t.id) + "</button></form>"
      : '<p class="qdone quiet">' +
        ((t.exported ?? []).length ? "已经出口：" + esc((t.exported ?? []).join("、")) : "可以出口为任务 · 在清单里写一行 来自：" + esc(t.id)) +
        "</p>") +
    "</li>"
  );
}
