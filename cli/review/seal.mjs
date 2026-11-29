// cli/review/seal.mjs
// 免审段的封存：--skip 凭什么落得下来。审查设置说这一段不用审，于是没有结论可落——
// 但段仍然要封，不然它永远开着，谁也签不了收。封存要写清凭什么不用审：
// 账本上"没人看过"必须留字，不能变成默认的沉默。
//
// 纯的：不读盘、不写盘、不印话；封存的账本形状由 verb 按这里交回的字段落。

import { openSegment, takingSegment } from "../../core/policy/segment.mjs";
import { sealBlockers } from "../../core/policy/sign/seal.mjs";
import { notYet } from "../../core/policy/gate/queued.mjs";
import { decided, refuse } from "./refusal.mjs";

export const sealPlan = ({ flags, session, config }) =>
  decided(() => {
    if (flags.all) refuse("--skip 封的是一段：--all 判的是整期，一次只用一个");
    const seg = flags.segment ? session.segments.find((one) => one.id === flags.segment) : openSegment(session);
    if (!seg)
      refuse(
        (flags.segment ? "会话 " + session.id + " 里没有段 " + flags.segment : "现在没有开着的段") +
          "：账本里的段是 " +
          (session.segments.map((one) => one.id + (one.closedAt ? "（已封存）" : "")).join("、") || "（一个都没有）"),
      );
    const take = takingSegment(session);
    if (seg.plannedAt !== null && take && take.id !== seg.id && seg.closedAt === null)
      refuse(notYet(seg.id, take.id));
    const blockers = sealBlockers(config, session, seg);
    if (blockers.length > 0) refuse("这一段不能封存：" + blockers.join("；"));
    if (!flags.why) refuse('封存要写清凭什么不用审：--why "…"');
    return { mode: "seal", segment: seg.id, why: flags.why };
  });
