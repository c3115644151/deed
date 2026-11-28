// cli/submit/entries.mjs
// 新条目怎么变成一条任务。这份文件只回答一个问题：清单里 - ? 那一行，
// 领什么号、进哪一段、排第几；来自：议题的写不写得进去。
//
// 纯的：号与段表都在 ctx 上，不读盘。
import { refuse } from "./refusal.mjs";
import { freeSlot, placeOf } from "./orders.mjs";
import { sectionTarget } from "./numbers.mjs";

export const addNew = (ctx, item) => {
  if (item.box !== "?") return false;
  const { plan, one } = ctx;
  if (!item.criteria) refuse("第 " + item.at + " 行是新条目，但没有写一行 标准：——没有标准就不算一件事");
  // 来自议题的条目：只认已经锁定出口的议题。没立过、没出口的写不进去——
  // 否则"从哪来"就成了一句随手指的一句话，议题那边也永远不知道自己出口了什么。
  if (item.topic !== undefined) {
    const home = (one.topics ?? []).find((one) => one.id === item.topic);
    if (!home) refuse("第 " + item.at + " 行写的是来自：" + item.topic + "，账本里没有这个议题——先 deed topic 立它");
    if (home.state !== "released")
      refuse("第 " + item.at + " 行写的是来自：" + item.topic + "，这个议题还" +
        (home.state === "draft" ? "没成立" : "没锁定出口") +
        "：等你在面板上按过出口那一下，它才能拆成任务");
  }
  const id = "T" + ctx.seq;
  ctx.seq += 1;
  ctx.specs.push({
    k: "task.add", s: one.id, id, title: item.title, criteria: item.criteria, files: [],
    source: item.source ?? null,
    ...(item.topic === undefined ? {} : { topic: item.topic }),
    segment: sectionTarget(ctx, item),
    order: freeSlot(placeOf(plan.items, item), ctx.usedOrders),
  });
  ctx.mentioned.add(id);
  return true;
};
