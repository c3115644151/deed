// policy/phrase/outcome：一条已经落进账本的结论，该怎么说给作者听。
//
// 为什么在判断层而不是适配器里：适配器只负责「送到」——送到哪个会话、带哪几行、什么时候叫。
// 「这一行是什么意思、该怎么念」是话术，和下一步的句子属于同一类，所以它们住在一起。
// 只看账本那一行，不看整本账重放出来的样子：叫醒的那一刻不需要重放整本账。
import { reviewOutcome } from "./outcome-review.mjs";

const oneLine = (row) => {
  const segment = String(row.segment ?? row.s ?? "");
  if (row.k === "verdict.pass") return "判决通过 · " + segment + "（这一段关了）";
  if (row.k === "review.overturn") return "结论被推翻 · " + segment + " · " + String(row.why ?? "").slice(0, 80);
  if (row.k === "sign") return "这一期签收了 · " + String(row.s ?? "");
  if (row.k === "segment.seal") return "段封了（免审）· " + segment;
  return "账本上多了一条结论 · " + row.k;
};

// 哪件事值得把作者叫回来：结论、判决、推翻、签收、封存。
// 清单出门不叫（那只是有人在读），撤回也不叫（作者自己撤的，再叫他一遍只是打转）。
// 这张表从前写在 adapters/dsh/verdicts.mjs 里，与上面这套话术分两处——同一个问题两个答案。
export const WAKES = new Set(["review.log", "verdict.pass", "review.overturn", "sign", "segment.seal"]);
export const wakes = (row) => WAKES.has(row.k);

// 一句话说清这条结论是什么：审查结论有自己的一整段，其余各一行。

// 作者照着改要看的全部：审查结论是一段，其余就那一行。
export const detailOutcome = (row) => (row.k === "review.log" ? reviewOutcome(row) : [oneLine(row)]);
