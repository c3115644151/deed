// replay/reducers/session/config: 设置的改动、这一期的名字与目标句——写下去的都是账本里的事实。
// 纯重放：doc 与 ev 进，改 doc；不读盘、不看时钟。
import { setGoal, setName } from "../../../facts/session-state.mjs";
import { sessionOf } from "../../../facts/session-of.mjs";

export const HANDLERS = {
  "config.change": (doc, ev) => {
    doc.changes.push({
      at: ev.at,
      key: ev.key,
      from: ev.from ?? null,
      to: ev.to,
      why: ev.why,
      by: ev.by ?? "user",
    });
    // The live threshold is a fact like any other. Judgments read it out of
    // this document, so the config file on disk is a mirror, not a source.
    doc.config = { ...(doc.config ?? {}), [ev.key]: ev.to };
    return;
  },
  "session.name": (doc, ev) => {
    const session = sessionOf(doc, ev);
    setName(session, { text: ev.text, at: ev.at, by: ev.by });
    return;
  },
  "goal.set": (doc, ev) => {
    const session = sessionOf(doc, ev);
    if (session.goal) session.goals.push(session.goal);
    setGoal(session, ev);
    return;
  },
};
