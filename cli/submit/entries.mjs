// cli/submit/entries.mjs
// 新条目怎么变成一条条目。这份文件只回答一个问题：清单里 - ? 那一行，
// 领什么号、进哪一段、排第几；来自：的那个号账本里有没有。
//
// 纯的：号与段表都在 ctx 上，不读盘。
import { badCriterion } from "./criterion.mjs";
import { refuse } from "./refusal.mjs";
import { sectionTarget } from "./numbers.mjs";

export const addNew = (ctx, item) => {
  if (item.box !== "?") return false;
  const { plan, one } = ctx;
  if (!item.criteria)
    // 位置由 note() 统一加在冒号前，这里从「新条目…」说起，不重复行号。
    refuse(
      "新条目，但没有写一行 标准：——没有标准就不算一件事。" +
        "照这样写：标准：期望：npm test => 129 pass（或 标准：看：屏幕上三个按钮都在）",
    );
  const why = badCriterion(item.criteria);
  if (why) refuse("标准核不出来：" + why);
  // 来自：写的是「第 N 轮」，或者旧账本里真记过的 D（已定）、O（未定）、R（已否）。
  // 账本里没有这个号就拒：否则"从哪来"成了一句随手指的话，那条链的第一环就断了。
  // 已定的号只认还在架上的（被推翻过的 D 号不能当来源：它已经不成立了）。
  if (item.topic !== undefined) {
    const id = String(item.topic).trim();
    const decided = (one.decided ?? []).find((one) => one.id === id);
    const opens = (one.opens ?? []).find((one) => one.id === id);
    const rejects = (one.rejects ?? []).find((one) => one.id === id);
    const round = /^第\s*(\d+)\s*轮$/u.exec(id);
    if (!decided && !opens && !rejects && !round)
      refuse("来自：" + id + "，账本里没有这一条——写 第 N 轮，或者指一条账本里真记得住的号（旧账本里的 D1 / O1 / R1）");
    if (decided && decided.overturnedAt !== null)
      refuse("来自：" + id + "，这一条已经被推翻过：不能当来源");
  }
  const id = "T" + ctx.seq;
  ctx.seq += 1;
  ctx.specs.push({
    k: "task.add", s: one.id, id, title: item.title, criteria: item.criteria, files: [],
    // 起点是**上一个检查点**（第一条条目没有时，是 HEAD 那一棵或空树），不是这一次拍的
    // 这一棵（§17.1）：盘上已经改好、还没落到哪条条目名下的东西，从这一刻起由这条条目认领。
    ck: ctx.startOfNew ? { sha: ctx.snap.sha, from: ctx.startOfNew } : { sha: ctx.snap.sha },
    source: item.source ?? null,
    ...(item.background === undefined ? {} : { background: item.background }),
    ...(item.topic === undefined ? {} : { topic: item.topic }),
    segment: sectionTarget(ctx, item),
  });
  ctx.mentioned.add(id);
  return true;
};
