// accept: 验收屏——每段的结论卡，以及签收要做的那几条。
// 结论卡的字面在 verdicts.mjs；这里管怎么摆、什么时候给按钮。
//
// 签收这一栏只印 policy 的闸表（gates.sign）：哪一格开着、差在哪、有没有挡住——
// 从前它另算三条勾（段都关了 / 没有未做 / 没有挡住），空档案时三条全中，
// 页面就显示成「一切就绪」。没有一期不等于一期已经结清，所以空态不印勾，只说出路。

import { goalOf } from "../../core/mechanisms/executors/session.mjs";
import { exemptSegments } from "../../core/policy/sign/exempt.mjs";
import { cmd, esc, screenHead, screenNav, when } from "./parts.mjs";
import { verdictCard } from "./verdicts.mjs";

export function acceptScreen(doc, session, config, zone, on, gates) {
  const segments = session ? session.segments : [];
  const sign = gates?.sign ?? null;
  const blockers = sign?.blockers ?? [];
  const signOpen = Boolean(sign?.open);
  // 没经过审查的段：有可判的东西、却没有记录在账本上结论（审查是可选的，跳过也行）。
  const unreviewed = exemptSegments(session);
  const sealed = segments.filter((segment) => segment.closedAt !== null);
  const cards = [...segments]
    .reverse()
    .map((segment) => verdictCard(session, segment, config, zone))
    .join("");

  const signed = session ? session.sign : null;
  const goal = session ? goalOf(session) : null;
  // 签收栏的三种样子，各自说的是同一份判断的三种结论：已经签过、可以签、还差几条。
  const signature = !session
    ? '<p class="quiet">还没有在推进的一期：没有段、没有条目，也就谈不上签收。</p>' +
      '<div class="dline">' + cmd("deed open --goal \"这一期要做成什么\"") + "</div>" +
      '<p class="quiet">这个工作区还没有账本时先 <code>deed init</code>；已经有账本时用 <code>deed sessions</code> 看有哪些档案。</p>'
    : signed
      ? '<p class="signwords">「' + esc(signed.words) + '」</p><p class="quiet">' + esc(signed.by) + " · " + when(signed.at, zone) + "</p>"
      : signOpen
        ? '<p class="ok">签收可行 · 各段都已经关了，每条都有着落</p>' +
          '<form class="gate" data-gate="sign">' +
          '<input class="gwords" type="text" placeholder="这一句就是你的原话" aria-label="签收要说的一句话">' +
          '<button class="gpress" type="submit">签收这一期</button></form>' +
          '<p class="quiet">按下后写入一行：谁、何时、签收原话。</p>'
        : '<p class="k">签收差这几条</p>' +
          (blockers.length
            ? '<ul class="blockers">' + blockers.map((one) => "<li>" + esc(one) + "</li>").join("") + "</ul>" +
              '<p class="quiet">先处理上面列出的阻塞项，再写下签收原话</p>'
            : '<p class="quiet">' + esc(sign?.why ?? "还不能签收") + "</p>") +
          '<p class="quiet">这几条由账本算出来：段内每条条目都有结果（交付或放弃），段才关；写着「延后」的也算没做完。</p>';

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
    signature +
    (unreviewed.length
      ? '<p class="k">没经过审查</p><ul class="exempts">' +
        unreviewed.map((segment) => "<li>" + esc(segment.id) + (segment.sealedWhy ? " · " + esc(segment.sealedWhy) : "") + "</li>").join("") +
        "</ul>"
      : "") +
    "</aside></div></section>"
  );
}
