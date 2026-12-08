// mechanisms/state: 哪几条机制此刻是启用的。只从账本的 mechanism.change 事实读。
import { MECHANISMS } from "./registry.mjs";
import { defaultEnabled } from "./host.mjs";

export function enabledOf(doc, cards = MECHANISMS) {
  const saved = doc?.mechanisms;
  if (!saved || typeof saved !== "object") return defaultEnabled(cards);
  const known = new Set(cards.map((one) => one.id));
  return new Set(cards.filter((one) => {
    if (!known.has(one.id)) return false;
    const savedOne = saved[one.id];
    if (savedOne?.installed === false) return false;
    if (savedOne?.state === "on") return true;
    if (savedOne?.state === "off") return false;
    return one.default === "on";
  }).map((one) => one.id));
}

export function stateOf(doc, id, cards = MECHANISMS) {
  return enabledOf(doc, cards).has(id) ? "on" : "off";
}

export function mechanismState(doc, cards = MECHANISMS) {
  const on = enabledOf(doc, cards);
  return cards.map((one) => ({
    id: one.id,
    tier: one.tier,
    default: one.default,
    installed: doc?.mechanisms?.[one.id]?.installed ?? true,
    on: on.has(one.id),
  }));
}
