// mechanisms/audit: 从事实层校验机制卡——字段、触发、兜底、依据，以及依赖图。
import { MECHANISMS } from "./registry.mjs";

const REQUIRED = ["id", "version", "tier", "default", "intent", "requires", "owns", "trigger", "reads", "decides", "writes", "reacts", "gate", "fallback", "evidence", "cost"];
const TIERS = ["flow", "optional", "experimental", "surface", "integration"];
const DEFAULTS = ["on", "off"];

const isHostTrigger = (kind) => String(kind).startsWith("host:");

export function auditCard(m, { kinds = null, verbs = null, exists = null, nodes = null, cards = MECHANISMS } = {}) {
  const bad = [];
  for (const field of REQUIRED) {
    const value = m[field];
    if (value === undefined || value === null || value === "") bad.push(field + " 缺");
    else if (Array.isArray(value) && field !== "requires" && value.length === 0 && field !== "decides" && field !== "writes" && field !== "reacts")
      bad.push(field + " 空");
    else if (typeof value === "string" && value.trim() === "") bad.push(field + " 空");
  }
  if (typeof m.id !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(m.id)) bad.push("id 要写成 kebab-case");
  if (typeof m.version !== "number" || m.version < 1) bad.push("version 要是正整数");
  if (!TIERS.includes(m.tier)) bad.push("tier 只能是 " + TIERS.join(" / "));
  if (!DEFAULTS.includes(m.default)) bad.push("default 只能是 on 或 off");
  if (!Array.isArray(m.requires)) bad.push("requires 要是数组");
  if (kinds) {
    for (const kind of [...(m.trigger ?? []), ...(m.writes ?? [])]) {
      if (isHostTrigger(kind)) continue;
      if (!kinds.includes(kind)) bad.push("不是账本里的事件类型：" + kind);
    }
  }
  if (verbs && typeof m.fallback === "string") {
    const found = m.fallback.match(/^deed\s+([a-z][a-z-]*)/);
    if (!found) bad.push("fallback 要以 deed <动词> 开头");
    else if (!verbs.includes(found[1])) bad.push("fallback 里的动词不存在：" + found[1]);
  }
  if (exists) {
    for (const file of m.evidence ?? []) if (!exists(file)) bad.push("依据文件不存在：" + file);
  }
  if (m.entry !== undefined && (typeof m.entry !== "string" || !m.entry.trim())) bad.push("entry 要写成模块路径");
  if (m.executor !== undefined) {
    if (!m.executor || typeof m.executor !== "object") bad.push("executor 要是对象");
    else {
      if (typeof m.executor.module !== "string" || !m.executor.module.trim()) bad.push("executor.module 缺");
      if (m.executor.export !== undefined && typeof m.executor.export !== "string") bad.push("executor.export 要是字符串");
    }
  }
  if (!m.owns || typeof m.owns !== "object") bad.push("owns 要是对象");
  else {
    if (typeof m.owns.question !== "string" || !m.owns.question.trim()) bad.push("owns.question 缺");
    for (const field of ["nodes", "prompts", "commands"]) {
      if (!Array.isArray(m.owns[field])) bad.push("owns." + field + " 要是数组");
    }
    if (nodes) for (const node of m.owns.nodes ?? []) if (!nodes.includes(node)) bad.push("不是节点词表里的节点：" + node);
  }
  const ids = new Set(cards.map((one) => one.id));
  for (const need of m.requires ?? []) if (!ids.has(need)) bad.push("依赖不存在：" + need);
  return { id: m.id ?? "(无 id)", tier: m.tier ?? "?", source: m.source ?? "unknown", ok: bad.length === 0, bad };
}

export function auditMechanisms(options = {}) {
  const cards = options.cards ?? MECHANISMS;
  const rows = cards.map((one) => auditCard(one, { ...options, cards }));
  // 依赖环：一条机制绕回自己，装配就没有先后。
  const byId = new Map(cards.map((one) => [one.id, one]));
  const state = new Map();
  const walk = (id, path) => {
    if (state.get(id) === "done") return null;
    if (state.get(id) === "walk") return [...path, id];
    state.set(id, "walk");
    for (const need of byId.get(id)?.requires ?? []) {
      const cycle = walk(need, [...path, id]);
      if (cycle) return cycle;
    }
    state.set(id, "done");
    return null;
  };
  for (const one of cards) {
    const cycle = walk(one.id, []);
    if (cycle) {
      const row = rows.find((one2) => one2.id === cycle[0]);
      row.ok = false;
      row.bad.push("依赖成环：" + cycle.join(" -> "));
      break;
    }
  }
  // 流程动作不能依赖可选/实验/界面/集成：去掉它们，主流就得断。
  for (const one of cards) {
    if (one.tier !== "flow") continue;
    for (const need of one.requires ?? []) {
      const dep = byId.get(need);
      if (dep && dep.tier !== "flow") {
        const row = rows.find((row2) => row2.id === one.id);
        row.ok = false;
        row.bad.push("流程机制依赖了 " + dep.tier + " 的 " + dep.id);
      }
    }
  }
  return rows;
}

export function disableImpact(id, cards = MECHANISMS) {
  const gone = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const one of cards) {
      if (gone.has(one.id)) continue;
      if ((one.requires ?? []).some((need) => gone.has(need))) {
        gone.add(one.id);
        grew = true;
      }
    }
  }
  gone.delete(id);
  return [...gone];
}
