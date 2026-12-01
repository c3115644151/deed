// taskcard: 一条任务现在是什么样——状态、份数、最近一次判定、交付记录、撤回。
// 「最近一次判定」那一段的措辞在 judgement.mjs；这里只把它摆进卡片。

import { LED, STATUS_WORD, chip, esc, linkRefs, pinsOf, when } from "./parts.mjs";
import { judgedParagraph, judgementOf } from "./judgement.mjs";

export function taskRow(task, zone, anchors, session) {
  const pins = task.evidence.length === 0 ? 0 : pinsOf(task.evidence[task.evidence.length - 1]).length;
  const proofs = task.evidence
    .map(
      (proof) =>
        '<li class="proof"><span class="dot"></span><span class="pclaim">' + esc(proof.claim) + "</span>" +
        '<span class="pmeta">' + esc(proof.by) + " · " + when(proof.at, zone) + "</span>" +
        '<span class="pins">' +
        pinsOf(proof)
          .map((one) => '<span class="ppin"><span class="ppath">' + esc(one.path) + "</span>" + chip(one.digest) + "</span>")
          .join("") +
        "</span></li>",
    )
    .join("");
  const undone = (task.undone ?? [])
    .map((one) => '<li class="undone">撤回了：' + esc(one.why) + "（" + esc(one.by) + " · " + when(one.at, zone) + "）</li>")
    .join("");
  // 「未声明路径」说的是清单上没写，不是这条交付什么也没碰：submit 建的条目没有声明，
  // 但它记账时量过工作区差，路径在交付记录里。两件事分开说，别让人以为交付是空的。
  const files =
    task.files.length > 0
      ? task.files.join("  ")
      : task.status === "done" || task.status === "accepted"
        ? ""
        : pins > 0
          ? "没声明路径 · 交付记下 " + pins + " 个"
          : "未声明路径";
  const last = task.evidence[task.evidence.length - 1];
  const batched = Boolean(last && last.batch);
  // 一行摘要：做了什么、看哪里。不点开也能读出这条活的结果——
  // 只有标题的清单，读完还是不知道它到底做成了什么。
  const gist = last
    ? String(last.claim).replace(/^交付：/u, "").split(String.fromCharCode(10))[0].slice(0, 96)
    : "";
  const judged = judgementOf(session, task);
  return (
    '<details class="task" data-status="' + task.status + '" data-q="' + esc((task.id + " " + task.title).toLowerCase()) + '">' +
    "<summary>" +
    '<span class="led ' + (LED[task.status] ?? "") + '"></span>' +
    '<span class="tid">' + esc(task.id) + "</span>" +
    '<span class="ttitle">' + esc(task.title) + "</span>" +
    '<span class="tmeta">' +
    (task.status === "accepted" ? "" :
      task.status === "done" && judged && !judged.outgrown && !judged.voidedAt
        ? '<span class="tstate">已交付</span>'
        : '<span class="tstate">' + (STATUS_WORD[task.status] ?? "") + "</span>") +
    (pins === 0 ? "" : '<span class="tpins">' + pins + " 份" + "</span>") +
    (batched ? '<span class="tbatch">同批</span>' : "") +
    ((task.undone && task.undone.length > 0) ? '<span class="tundone">撤 ' + task.undone.length + "</span>" : "") +
    ((task.revived && task.revived.length > 0) ? '<span class="trevived">撤回过放弃</span>' : "") +
    (judged && !judged.outgrown && !judged.voidedAt
      ? '<span class="tjudge ' + (judged.verdict === "met" ? "ok" : "no") + '">' + (judged.verdict === "met" ? "判过" : "没过") + "</span>"
      : "") +
    "</span>" +
    '<span class="tfiles">' + esc(files) + "</span>" +
    (gist ? '<span class="tgist">' + esc(gist) + "</span>" : "") +
    "</summary>" +
    '<div class="tbody">' +
    (task.topic
      ? '<p class="k">来自议题</p><p class="crit">' +
        (anchors.ids.has(task.topic)
          ? '<a class="xref" href="#' + esc(task.topic) + '" data-screen="discuss">' + esc(task.topic) + "</a>"
          : esc(task.topic)) +
        "</p>"
      : "") +
    (task.source ? '<p class="k">依据</p><p class="crit">' + linkRefs(task.source, anchors) + "</p>" : "") +
    '<p class="k">做完的标准</p><p class="crit">' + esc(task.criteria) + "</p>" +
    judgedParagraph(judged, zone) +
    '<p class="k">交付记录</p>' +
    (proofs ? '<ul class="proofs">' + proofs + "</ul>" : '<p class="quiet">还没有交付</p>') +
    (undone ? '<ul class="undones">' + undone + "</ul>" : "") +
    (task.changed && task.changed.length > 0 ? '<p class="k">交付时真动过</p><p class="moved">' + esc(task.changed.join("  ")) + "</p>" : "") +
    (task.why ? '<p class="k">停在这里</p><p class="quiet">' + esc(task.why) + "</p>" : "") +
    "</div></details>"
  );
}
