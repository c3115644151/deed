// accept: 验收屏——每段的结论卡，以及签收要做的那几条。
// 结论卡的字面在 verdicts.mjs；这里管怎么摆、什么时候给按钮。

import { goalOf } from "../../core/mechanisms/executors/session.mjs";
import { exemptSegments } from "../../core/policy/sign/exempt.mjs";
import { check, esc, screenHead, screenNav, when } from "./parts.mjs";
import { verdictCard } from "./verdicts.mjs";

export function acceptScreen(doc, session, config, zone, on, gates) {
  const segments = session ? session.segments : [];
  const tasks = session ? session.tasks : [];
  // 签收这一格开不开、差在哪，只有 policy 的闸表说（gates.sign 带 blockers）。
  // 这里从前自己算一遍 signBlockers、也自己取"第一个没关的段"（那是 openSegment，
  // 不是接收交付的那一段），于是同一屏上的两句判断各有一份。
  const signOpen = Boolean(gates?.sign?.open);
  const blocks = gates?.sign?.blockers ?? [];
  // 没经过审查的段：有可判的东西、却没有记录在账本上结论（审查是可选的，跳过也行）。
  const unreviewed = exemptSegments(session);
  const sealed = segments.filter((segment) => segment.closedAt !== null);
  const todo = tasks.filter((task) => task.status === "todo").length;
  const cards = [...segments]
    .reverse()
    .map((segment) => verdictCard(session, segment, config, zone))
    .join("");

  const signed = session && session.sign;
  const goal = session ? goalOf(session) : null;
  return (
    '<section class="screen' + (on ? " on" : "") + '" data-screen="accept" id="screen-accept">' +
    screenHead("03", "验收", "判过什么、谁判的、还差谁一句话", sealed.length + " 段判过") +
    // 十九段各带一份结论，这一屏最长的就是这里：目录先给，点一下跳到那一段。
    screenNav(
      [...segments].reverse().map((one) => ({ id: one.id, screen: "accept", note: one.verdict ?? "没有结论" })),
      "结论",
    ) +
    (goal ? '<p class="goal"><span class="k">这一期要做成什么</span>' + esc(goal) + "</p>" : "") +
    '<div class="cols">' +
    '<div class="col">' +
    '<h3 class="colh">结论</h3>' + (cards || '<p class="quiet">还没有审查结论</p>') +
    "</div>" +
    '<aside class="col side">' +
    '<h3 class="colh">签收</h3>' +
    '<ul class="checks">' +
    check(sealed.length === segments.length, "每一段都关了", segments.length - sealed.length ? "还有 " + (segments.length - sealed.length) + " 段未关闭：段内还有条目没有结果" : "") +
    check(todo === 0, "没有未做的条目", todo ? "还有 " + todo + " 条" : "") +
    check(blocks.length === 0, "没有挡住的项", blocks.length ? blocks.length + " 条，见下" : "") +
    "</ul>" +
    (signed
      ? '<p class="signwords">「' + esc(signed.words) + '」</p><p class="quiet">' + esc(signed.by) + " · " + when(signed.at, zone) + "</p>"
      : !signOpen
        ? blocks.length
          ? '<ul class="blockers">' + blocks.map((one) => "<li>" + esc(one) + "</li>").join("") + "</ul>" +
            '<p class="quiet">先处理上面列出的阻塞项，再写下签收原话</p>'
          : '<p class="quiet">' + esc(gates?.sign?.why ?? "还不能签收") + "</p>"
        : '<p class="ok">签收可行 · 全部条件已满足</p>' +
          '<form class="gate" data-gate="sign">' +
          '<input class="gwords" type="text" placeholder="这一句就是你的原话" aria-label="签收要说的一句话">' +
          '<button class="gpress" type="submit">签收这一期</button></form>' +
          '<p class="quiet">按下后写入一行：谁、何时、签收原话。</p>') +
    (unreviewed.length
      ? '<p class="k">没经过审查</p><ul class="exempts">' +
        unreviewed.map((segment) => "<li>" + esc(segment.id) + (segment.sealedWhy ? " · " + esc(segment.sealedWhy) : "") + "</li>").join("") +
        "</ul>"
      : "") +
    "</aside></div></section>"
  );
}
