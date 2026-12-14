// replay/reducers/session/close: 这一期怎么收场——签收（带着谁、从哪按的）与搁下（带着为什么）。
// 纯重放：doc 与 ev 进，改 doc；不读盘、不看时钟。
import { MEANING, meaningOf } from "../../../events/shape.mjs";
import { closeAt, endByShelve, endBySign, setTitle } from "../../../facts/session-state.mjs";
import { settledStatus } from "../../../facts/segment.mjs";
import { sessionOf } from "../../../facts/session-of.mjs";
import { noway } from "../../../facts/errors.mjs";

export const HANDLERS = {
  "sign": (doc, ev) => {
    const session = sessionOf(doc, ev);
    // 强制签收（D9）：当事人明知还有没结清的，仍把这一期收掉——它带着标记留记录在账本上上。
    const forced = meaningOf(ev) >= MEANING.forcedSign && ev.forced === true;
    // 有着落＝交付、收下、放弃（facts/segment.mjs 的 settledStatus）：交付过就是有着落，
    // 审查是可选的，不再要求「判过」。
    const left = session.tasks.filter((one) => !settledStatus(one));
    if (!forced && left.length > 0) noway(`还有没结清的：${left.map((one) => `${one.id} ${one.status}`).join("、")}`);
    // 谁按的这一下、从哪按的：账本要读得出是人按的，还是人从命令行强的。
    setTitle(session, ev.title, ev.words);
    endBySign(session, { words: ev.words, by: ev.by, via: ev.via, at: ev.at, forced });
    closeAt(session, ev.at);
  },
  // 搁下：这一期不做了，理由留在账本上。它和签收的收场是两件事，不共用一段代码——
  // 原来这里抄了一份 sign 的分支，里面 `ev.k === "sign"` 恒假，等于一段永远走不到的代码。
  "shelve": (doc, ev) => {
    const session = sessionOf(doc, ev);
    endByShelve(session, { why: ev.why, at: ev.at });
    closeAt(session, ev.at);
  },
};
