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
export function topicCard(t, size, gates) {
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
    "</div>" +
    '<p class="atext">' + esc(t.title) + "</p>" +
    (t.body
      ? (String(t.body).length > 120
        ? '<details class="body"><summary>' + esc(headline(t.body)) + "…</summary>" +
          '<p class="qdone">' + esc(t.body) + "</p></details>"
        : '<p class="qdone">' + esc(t.body) + "</p>")
      : '<p class="quiet">还没有正文</p>') +
    (t.state === "draft" && !hasBody(t)
      ? '<p class="quiet">还没有正文：deed topic ' + esc(t.id) + ' --body "这一条要定下来的那句话"</p>'
      : gate
      ? '<form class="gate small" data-gate="' + gate + '" data-topic="' + esc(t.id) + '">' +
        '<button class="gpress" type="submit">' + WORD[t.state] + " " + esc(t.id) + "</button></form>"
      : '<p class="qdone quiet">' +
        ((t.exported ?? []).length ? "已经出口：" + esc((t.exported ?? []).join("、")) : "可以出口为任务 · 在清单里写一行 来自：" + esc(t.id)) +
        "</p>") +
    "</li>"
  );
}
