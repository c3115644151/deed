// accept: 验收屏——每段的结论卡、期审、以及签收要做的那几条。
// 判决卡与期审卡的字面在 verdicts.mjs；这里管怎么摆、什么时候给按钮。

import { lastPeriodBrief, needsPeriodReview, periodFresh } from "../../core/policy/period.mjs";
import { goalOf } from "../../core/policy/session.mjs";
import { takingSegment } from "../../core/policy/segment.mjs";
import { check, esc, screenHead, when } from "./parts.mjs";
import { periodVerdictCard, verdictCard } from "./verdicts.mjs";

export function acceptScreen(doc, session, config, zone, on, gates) {
  const segments = session ? session.segments : [];
  const tasks = session ? session.tasks : [];
  // 签收这一格开不开、差在哪，只有 policy 的闸表说（gates.sign 带 blockers）。
  // 这里从前自己算一遍 signBlockers、也自己取"第一个没关的段"（那是 openSegment，
  // 不是收活的那一段），于是同一屏上的两句判断各有一份。
  const signOpen = Boolean(gates?.sign?.open);
  const blocks = gates?.sign?.blockers ?? [];
  const taking = takingSegment(session);
  const unreviewed = segments.filter((segment) => segment.verdict === "exempt");
  const sealed = segments.filter((segment) => segment.closedAt !== null);
  const todo = tasks.filter((task) => task.status === "todo").length;
  const cards = [...segments]
    .reverse()
    .map((segment) => verdictCard(session, segment, taking, config, zone, gates))
    .join("");
  const periodCard = periodVerdictCard(session, zone);
  // 期审也一样由人按下才开始：按钮只在该期审、又没人在判的时候亮。
  const periodAsk = (() => {
    // 只问闸表：期审该不该开，这件事在 policy 说，页面不自己判一遍。
    if (!gates?.periodReview?.open) return "";
    return '<form class="gate small" data-gate="period-review">' +
      '<span class="gask">这一期做成的样子，由你按下去才开审</span>' +
      '<button class="gpress" type="submit">开始期审</button></form>';
  })();
  const signed = session && session.sign;
  const goal = session ? goalOf(session) : null;
  return (
    '<section class="screen' + (on ? " on" : "") + '" data-screen="accept" id="screen-accept">' +
    screenHead("03", "验收", "判过什么、谁判的、还差谁一句话", sealed.length + " 段判过") +
    (goal ? '<p class="goal"><span class="k">这一期要做成什么</span>' + esc(goal) + "</p>" : "") +
    '<div class="cols">' +
    '<div class="col">' +
    '<h3 class="colh">结论</h3>' + (periodAsk || "") + (periodCard || "") + (cards || '<p class="quiet">还没有审查结论</p>') +
    "</div>" +
    '<aside class="col side">' +
    '<h3 class="colh">签收</h3>' +
    '<ul class="checks">' +
    check(sealed.length === segments.length, "每一段都有结局", segments.length - sealed.length ? "还有 " + (segments.length - sealed.length) + " 段没有结局（等判决或免审封存）" : "") +
    check(todo === 0, "没有未做的条目", todo ? "还有 " + todo + " 条" : "") +
    check(blocks.length === 0, "没有挡住的项", blocks.length ? blocks.length + " 条，见下" : "") +
    "</ul>" +
    (signed
      ? '<p class="signwords">「' + esc(signed.words) + '」</p><p class="quiet">' + esc(signed.by) + " · " + when(signed.at, zone) + "</p>"
      : !signOpen
        ? blocks.length
          ? '<ul class="blockers">' + blocks.map((one) => "<li>" + esc(one) + "</li>").join("") + "</ul>" +
            '<p class="quiet">先把上面挡路的清掉，再签这一句原话</p>'
          : '<p class="quiet">' + esc(gates?.sign?.why ?? "还不能签收") + "</p>"
        : '<p class="ok">签收可行 · 该结的都结了</p>' +
          '<form class="gate" data-gate="sign">' +
          '<input class="gwords" type="text" placeholder="这一句就是你的原话" aria-label="签收要说的一句话">' +
          '<button class="gpress" type="submit">签收这一期</button></form>' +
          '<p class="quiet">按下去只写一行账：谁、什么时候、说了什么。命令行那条路已经关了。</p>') +
    (unreviewed.length
      ? '<p class="k">没经过审查</p><ul class="exempts">' +
        unreviewed.map((segment) => "<li>" + esc(segment.id) + (segment.sealedWhy ? " · " + esc(segment.sealedWhy) : "") + "</li>").join("") +
        "</ul>"
      : "") +
    "</aside></div></section>"
  );
}
