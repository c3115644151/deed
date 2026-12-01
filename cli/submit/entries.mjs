// cli/submit/entries.mjs
// 新条目怎么变成一条任务。这份文件只回答一个问题：清单里 - ? 那一行，
// 领什么号、进哪一段、排第几；来自：的那个号账本里有没有。
//
// 纯的：号与段表都在 ctx 上，不读盘。
import { badCriterion } from "./criterion.mjs";
import { refuse } from "./refusal.mjs";
import { slotFor } from "./orders.mjs";
import { sectionTarget } from "./numbers.mjs";

export const addNew = (ctx, item) => {
  if (item.box !== "?") return false;
  const { plan, one } = ctx;
  if (!item.criteria) refuse("第 " + item.at + " 行是新条目，但没有写一行 标准：——没有标准就不算一件事");
  const why = badCriterion(item.criteria);
  if (why) refuse("第 " + item.at + " 行的标准核不出来：" + why);
  // 来自：写的是四格里的一格——D（已定）、O（未定）、R（已否）或第 N 轮。
  // 账本里没有这个号就拒：否则"从哪来"成了一句随手指的话，那条链的第一环就断了。
  // 已定的号只认还在架上的（被推翻过的 D 号不能当来源：它已经不成立了）。
  if (item.topic !== undefined) {
    const id = String(item.topic).trim();
    const decided = (one.decided ?? []).find((one) => one.id === id);
    const opens = (one.opens ?? []).find((one) => one.id === id);
    const rejects = (one.rejects ?? []).find((one) => one.id === id);
    const round = /^第\s*(\d+)\s*轮$/u.exec(id);
    if (!decided && !opens && !rejects && !round)
      refuse("第 " + item.at + " 行写的是来自：" + id + "，账本里没有这一条——先 deed decide 把它落成一格，或者写 第 N 轮");
    if (decided && decided.overturnedAt !== null)
      refuse("第 " + item.at + " 行写的是来自：" + id + "，这一条已经被推翻过：不能当来源");
  }
  const id = "T" + ctx.seq;
  ctx.seq += 1;
  ctx.specs.push({
    k: "task.add", s: one.id, id, title: item.title, criteria: item.criteria, files: [],
    source: item.source ?? null,
    ...(item.background === undefined ? {} : { background: item.background }),
    ...(item.topic === undefined ? {} : { topic: item.topic }),
    segment: sectionTarget(ctx, item),
    order: slotFor(ctx, item),
  });
  ctx.mentioned.add(id);
  return true;
};
