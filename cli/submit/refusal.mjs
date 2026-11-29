// cli/submit/refusal.mjs
// 落不下去时怎么停。这份文件只回答一个问题：规则在 build 中途说不的时候，
// 那句话怎么交出去，以及「这一条被拒之后，这一批还接着判不判」。

// 拒绝的哨兵：只在 build 之内抛出，planEvents 一定接得住。不带 refused 标记——
// 万一漏出去，guard 会把它当成意外（印一行、非零退出），而不是当成已被拒绝而静默收下。
export class PlanRefused {
  constructor(message) {
    this.message = message;
  }
}
export const refuse = (message) => {
  throw new PlanRefused(message);
};

// 一次报全：整批是原子的，一处说不通整批都不落；但「一处」不该等于「一句」。
// 逐条判的时候，一条说不通就把它记下来、把这一条的改动回滚，接着判下一条——
// 改一条再来一条（实测最长连败 7 次、每条交付平均 2.5 次 submit）是白白烧掉的来回。
//
// 回滚只回这一条碰过的东西：事件表的长度、领到的号、以及那几张「这一批里都提到过谁」的表。
// 账本里已经有的条目一个字段都不改，所以回滚不会让下一条看到半条状态。
export const checkpoint = (ctx) => ({
  specs: ctx.specs.length,
  seq: ctx.seq,
  topNumber: ctx.topNumber,
  mentioned: new Set(ctx.mentioned),
  bySection: new Map(ctx.bySection),
  usedOrders: new Set(ctx.usedOrders),
  planOf: new Map(ctx.planOf),
});

export const rewind = (ctx, mark) => {
  ctx.specs.length = mark.specs;
  ctx.seq = mark.seq;
  ctx.topNumber = mark.topNumber;
  ctx.mentioned = mark.mentioned;
  ctx.bySection = mark.bySection;
  ctx.usedOrders = mark.usedOrders;
  ctx.planOf = mark.planOf;
};

// 一条落不下去：where 说它在清单的哪一条（收尾三查是整批级的，没有位置）。
export const note = (ctx, where, why) => {
  ctx.problems.push({ where, why });
};

// 印给人看的位置：清单上第几行、哪一条。清单解析给的是行号。
export const whereOf = (item) =>
  "第 " + (item.at ?? "?") + " 行" + (item.id ? " · " + item.id : "");
