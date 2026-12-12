// cli/submit/numbers.mjs
// 清单上的这一节归哪一段、新的一段领什么号。这份文件只回答这一个问题。
//
// 纯的：段表与号都在传进来的 ctx 上，不读盘。
import { refuse } from "./refusal.mjs";

// 清单的每一节是一个段：写了段号的落那一段，空着节的当场领一个新号（预备段）。
// 接收交付只有一段：这一段之外的段只能记条目，交付要等它轮到。
export const sectionTarget = (ctx, item) => {
  const { one } = ctx;
  if (ctx.bySection.has(item.section)) return ctx.bySection.get(item.section);
  const title = String(item.sectionTitle ?? "").trim();
  let id;
  if (title) {
    if (!one.segments.some((seg) => seg.id === title))
      refuse(
        "清单里写了一节「## 段 " + title + "」：段不能自己起名——段号由 submit 发（写成空标题的 ## 段）。"
        + "这一段做什么，写在条目里或速记里；已有段的标题照账本上的号写",
      );
    const home = one.segments.find((seg) => seg.id === title);
    if (home.closedAt !== null) refuse("段 " + title + " 已经关闭：新条目进不去，另开一段写");
    // 在审的段**照收新条目**：冻结管的是"手上那一份清单里列的条目"
    // 不能交付、不能撤回；新加的一条不在那一份里，它进的是下一份清单。
    // 以前把新条目也挡在外面，结果是每有一笔临时活就得多开一段。
    id = title;
  } else if (ctx.take && ![...ctx.bySection.values()].includes(ctx.take.id)) {
    // 空标题的第一节就是现在接收交付的那一段：草稿里它本来写着段号，
    // 手写一份没写号时按"手上那一段"理解，不然一条活都落不下去。
    // 前面已经认领过它的话，再一个空节就是新的一段。
    // 同样：手上这一段在审也照收新条目（它们进下一份清单）。
    id = ctx.take.id;
  } else {
    ctx.topNumber += 1;
    id = one.id + "." + ctx.topNumber;
    ctx.specs.push({ k: "segment.plan", s: one.id, segment: id });
  }
  // 一段放多少条，由写清单的人决定，不由一个数字拦。
  // 这里曾经有一道 20 条的上限（"大到一次读不完"）：这个账本里它一次也没生效过——
  // 段最大到 79 条，拦的时机（还没出过清单）早就过了。一扇从没拦过人的门，
  // 只是让人多写一节 ##（要点 P87）。清单读得完读不完，靠它自己折起，不靠这道闸。
  ctx.bySection.set(item.section, id);
  return id;
};

// 先把各节对应的段定下来（该领号的先领）：条目按文件顺序落，而 改到下一段 依赖
// "下一段已经排好"，所以段的声明必须走在条目前面。每一节都排在队里——哪怕它只印着
// 历史条目（那一节对上的是已经关闭的段，从此不再认领"现在接收交付的那一段"）。
export const declareSections = (ctx) => {
  const { plan, one } = ctx;
  for (const sec of plan.sections) {
    const takes = plan.items.some((item) => item.section === sec.index && item.box === "?");
    const title = String(sec.title ?? "").trim();
    if (title && !takes) {
      if (!ctx.bySection.has(sec.index) && one.segments.some((seg) => seg.id === title)) ctx.bySection.set(sec.index, title);
      continue;
    }
    if (!title && !takes) continue;
    sectionTarget(ctx, { section: sec.index, sectionTitle: sec.title });
  }
};
