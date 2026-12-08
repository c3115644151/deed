// mechanisms/dispatch: 事件 → 机制。只做匹配，不执行；执行者拿到命中的机制再决定做什么。
import { MECHANISMS } from "./registry.mjs";

export function mechanismsFor(events, cards = MECHANISMS) {
  const kinds = new Set((events ?? []).map((one) => one?.k).filter(Boolean));
  return cards.filter((one) => one.trigger.some((kind) => kinds.has(kind)));
}

export function dispatch({ doc, events, handlers = {} }) {
  return mechanismsFor(events).map((one) => {
    const run = handlers[one.id];
    return run ? { id: one.id, result: run(doc, events) } : { id: one.id, result: null };
  });
}
