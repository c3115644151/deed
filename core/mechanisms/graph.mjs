// mechanisms/graph: 机制声明图。节点是卡，边是 requires；启用与否只影响标记，不改图的形状。
import { MECHANISMS } from "./registry.mjs";
import { defaultEnabled, resolve } from "./host.mjs";

export const TIER_ORDER = ["flow", "experimental", "optional", "surface", "integration"];

export function graphOf({ cards = MECHANISMS, enabled = defaultEnabled(cards) } = {}) {
  const ids = new Set(cards.map((one) => one.id));
  const plan = resolve({ cards, enabled });
  const rank = new Map(plan.order.map((id, index) => [id, index]));
  const nodes = cards
    .map((one) => ({
      id: one.id,
      tier: one.tier,
      on: enabled.has(one.id),
      requires: [...(one.requires ?? [])],
      executor: Boolean(one.executor),
      entry: one.entry ?? null,
      nodes: [...(one.owns?.nodes ?? [])],
      source: one.source ?? "unknown",
    }))
    .sort((a, b) => (rank.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (rank.get(b.id) ?? Number.MAX_SAFE_INTEGER) || a.id.localeCompare(b.id));
  const edges = nodes.flatMap((one) => one.requires.map((need) => ({ from: need, to: one.id })));
  const missing = edges.filter((one) => !ids.has(one.from));
  return { nodes, edges, missing, order: plan.order, problems: plan.problems, enabled: [...enabled] };
}
