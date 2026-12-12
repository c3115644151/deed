// mechanisms/host: 插件宿主。它只做装配：谁在启用、按什么顺序、和谁抢同一个问题域或节点、缺了依赖怎么办。
// 它不执行机制，也不写业务判断。
import { MECHANISMS } from "./registry.mjs";

export const LIFECYCLE = ["install", "enable", "disable", "uninstall", "migrate"];

export function defaultEnabled(cards = MECHANISMS) {
  return new Set(cards.filter((one) => one.default === "on").map((one) => one.id));
}

export function resolve({ cards = MECHANISMS, enabled = defaultEnabled(cards), force = false } = {}) {
  const active = new Set(enabled);
  const byId = new Map(cards.map((one) => [one.id, one]));
  const problems = [];
  for (const id of active) {
    if (!byId.has(id)) problems.push({ kind: "unknown", detail: "没有这条机制：" + id });
  }
  // 依赖缺失：缺的是硬依赖，停用闭包会带走它。
  for (const id of active) {
    for (const need of byId.get(id)?.requires ?? []) {
      if (!active.has(need)) {
        problems.push({
          kind: "missing",
          detail: id + " 依赖 " + need + "，但它没有启用",
          impact: [id, ...(disableImpactOf(need, cards, active) ?? [])],
        });
      }
    }
  }
  // 问题域与节点：两个启用的机制不能同时拥有同一个。
  const activeCards = [...active].map((id) => byId.get(id)).filter(Boolean);
  for (let i = 0; i < activeCards.length; i += 1) {
    for (let j = i + 1; j < activeCards.length; j += 1) {
      const a = activeCards[i];
      const b = activeCards[j];
      const sameQuestion = a.owns?.question && a.owns.question === b.owns?.question;
      const sharedNode = (a.owns?.nodes ?? []).find((node) => (b.owns?.nodes ?? []).includes(node));
      const sharedPrompt = (a.owns?.prompts ?? []).find((prompt) => (b.owns?.prompts ?? []).includes(prompt));
      if (sameQuestion || sharedNode || sharedPrompt) {
        const what = sameQuestion ? "问题域 " + a.owns.question : sharedNode ? "节点 " + sharedNode : "提示 " + sharedPrompt;
        problems.push({ kind: "conflict", detail: a.id + " 与 " + b.id + " 抢同一个" + what, pair: [a.id, b.id] });
      }
    }
  }
  // 装配顺序：依赖在前。环已经由 audit 抓；这里只取一个稳定顺序。
  const order = [];
  const mark = new Map();
  const visit = (id) => {
    if (mark.get(id) === "done") return;
    if (mark.get(id) === "walk") return;
    mark.set(id, "walk");
    for (const need of byId.get(id)?.requires ?? []) if (active.has(need)) visit(need);
    mark.set(id, "done");
    order.push(id);
  };
  for (const id of [...active].sort()) visit(id);
  const ok = problems.length === 0 || (force && problems.every((one) => one.kind !== "unknown"));
  return { ok, force, enabled: [...active], order, problems, cards: order.map((id) => byId.get(id)) };
}

function disableImpactOf(id, cards, active) {
  const gone = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const one of cards) {
      if (!active.has(one.id) || gone.has(one.id)) continue;
      if ((one.requires ?? []).some((need) => gone.has(need))) {
        gone.add(one.id);
        grew = true;
      }
    }
  }
  gone.delete(id);
  return [...gone];
}

// 停掉一条会带走谁：只有一处算这个闭包，命令面也用这一份（同一件事不写两遍）。
export function disableImpact(id, cards = MECHANISMS, enabled = defaultEnabled(cards)) {
  return disableImpactOf(id, cards, enabled);
}
