// cli/session/look.mjs：命令层要的几个小查询——这一期是谁、下一个号是什么、一句话怎么拆、命令面长什么样。
// 它们都是纯函数，凭什么也不改账本。
import { currentSession, sessionById } from "../../core/mechanisms/executors/session.mjs";
import { proofsOf } from "../../core/facts/task.mjs";

import { SPEC } from "../spec.mjs";

import { fail } from "./report.mjs";

export const session = (doc) => {
  const found = currentSession(doc);
  if (!found) fail("现在没有聚焦的档案：deed open 开一份，或 deed session S01 指定已有的一份");
  return found;
};

// --session lets a parked period still be read and addressed; writes into a
// closed period are refused by fold, not here.
export const targetSession = (doc, flags) => {
  if (!flags.session) return session(doc);
  const found = sessionById(doc, String(flags.session));
  if (!found) fail("账本里没有这个会话：" + flags.session);
  return found;
};

export const nextId = (doc, prefix) => {
  const used = doc.sessions.flatMap((one) => [
    ...one.tasks.map((t) => t.id), ...one.asks.map((a) => a.id),
    ...(one.topics ?? []).map((t) => t.id),
    // 讨论四格的号也走这一处：D 是已定、O 是未定、R 是已否。不扫它们，第二条已定会领到 D1。
    ...(one.decided ?? []).map((t) => t.id), ...(one.opens ?? []).map((t) => t.id), ...(one.rejects ?? []).map((t) => t.id),
  ]);
  const numbers = used
    .filter((id) => id.startsWith(prefix))
    .map((id) => Number(id.slice(prefix.length)))
    .filter((n) => Number.isInteger(n));
  return prefix + (Math.max(0, ...numbers) + 1);
};

// A refusal must reach the terminal: process.exit() would cut the pipe before
// the line lands on Windows, so the refusal travels as a thrown value instead.


// Reporting a refusal is separate from raising one: a catch block that raised
// again would escape the very guard that was supposed to swallow it.

// 撤的是哪份字节，撤的那一刻就写下：重放再去推，等于让后来的形状改口。
// 撤回只有一条路：清单里把勾去掉再 submit。这里只负责把那件事记下来。
export const undoesOf = (task) => {
  const last = task.evidence[task.evidence.length - 1];
  // 记了哪些字节只有一处答案：core/facts/task.mjs 的 proofsOf。
  return last ? proofsOf(last) : null;
};

export function split(value) {
  if (value === undefined || value === null || value === true) return [];
  return String(value)
    .split(",")
    .map((one) => one.trim())
    .filter(Boolean);
}

export function list(value) {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

export function show(value) {
  if (value === undefined) return "—";
  if (Array.isArray(value)) return value.length === 0 ? "—" : value.join("、");
  return String(value);
}


// 旧账本替人签过名：判决和签收以前默认写 by: "user"，于是 agent 交付、判决、签收
// 一条龙之后，记录上写着是用户按的。现在名字由通道决定——命令写的行是 agent 做的，
// 面板按的行是人按的（via:"panel"），没有参数可填，也没有推断。
// 命令面的纯数据：动词 → 开关名（不带 --）。core/stale 只认这份数据，不认 SPEC 的形状。
export const commandSurface = () =>
  Object.fromEntries(Object.entries(SPEC).map(([verb, spec]) => [verb, (spec.flags ?? []).slice()]));

