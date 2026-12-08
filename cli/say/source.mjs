// cli/say/source: 这一轮的原话从哪来——位置参数、stdin，或宿主交来的 --from。
// 解析方式与写法（引号、换行、消息号）的规则都在这里；动词只负责把原话记进账本。
import fs from "node:fs";
import { fail } from "../session.mjs";

// --from 的写法是 <谁交来的>:<会话>:<消息号>：最后那个冒号之后是消息号，前面第一个冒号之前是通道。
export const fromFlag = (raw) => {
  const text = String(raw ?? "").trim();
  if (!text) return null;
  const at = text.lastIndexOf(":");
  if (at <= 0 || at === text.length - 1) fail('--from 的写法是 <谁交来的>:<会话>:<消息号>，例如 --from dsh:session-abc:msg-1');
  const origin = text.slice(0, at).split(":")[0];
  const mid = text.slice(at + 1);
  if (!origin) fail("--from 要写清是谁交来的：--from dsh:<会话>:<消息号>");
  return { origin, mid };
};

// 没有位置参数时读 stdin——中文、引号、换行走 argv 会在 Windows 上被拆坏。
export const piped = (words) => {
  if (words.length > 0 || process.stdin.isTTY) return "";
  try {
    return fs.readFileSync(0, "utf8");
  } catch {
    return "";
  }
};

// 这一轮说的那一句：位置参数优先，其次是真的从管道里交来的原文。
export const saidWords = (words) => (words.length > 0 ? words.join(" ") : piped(words));
