// decide 域：讨论的四格。一条事件，target 说落进哪一格。
// 纯重放：doc 与 ev 进，改 doc；不读盘、不看时钟。
import { addDecided, addOpen, addRejected, closeOpen, overturnDecided, setMain } from "../../facts/decide-state.mjs";
import { noway } from "../../facts/errors.mjs";
import { sessionOf } from "../../facts/session-of.mjs";

const roundOf = (session) => session.turns.filter((one) => one.who === "user").length;

export const HANDLERS = {
  "decision": (doc, ev) => {
    const session = sessionOf(doc, ev);
    const round = roundOf(session);
    const by = ev.by;
    if (ev.target === "main") return setMain(session, { text: ev.text, why: ev.why, at: ev.at, by, round });
    if (ev.target === "decided")
      return addDecided(session, { id: ev.id, text: ev.text, why: ev.why, counter: ev.counter, at: ev.at, by, round });
    if (ev.target === "open") return addOpen(session, { id: ev.id, text: ev.text, stuck: ev.stuck, at: ev.at, by, round });
    if (ev.target === "rejected")
      return addRejected(session, { id: ev.id, text: ev.text, why: ev.why, revive: ev.revive, at: ev.at, by, round });
    if (ev.target === "overturn") {
      const one = session.decided.find((it) => it.id === ev.id);
      if (!one) noway("账本里没有已定 " + ev.id, "not-here");
      if (one.overturnedAt !== null) noway("已定 " + ev.id + " 已经被推翻过：账本不往回改");
      return overturnDecided(session, { id: ev.id, why: ev.why, at: ev.at });
    }
    if (ev.target === "close") {
      const one = session.opens.find((it) => it.id === ev.id);
      if (!one) noway("账本里没有未定 " + ev.id, "not-here");
      if (one.resolvedAt !== null) noway("未定 " + ev.id + " 已经结过：账本不往回改");
      return closeOpen(session, { id: ev.id, by, at: ev.at });
    }
    return noway("decision 的 target 写错了：" + String(ev.target), "malformed");
  },
};
