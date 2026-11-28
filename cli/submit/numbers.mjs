// cli/submit/numbers.mjs
// 清单上的这一节归哪一段、新的一段领什么号。这份文件只回答这一个问题。
//
// 纯的：段表与号都在传进来的 ctx 上，不读盘。
import { SEGMENT_MAX, segmentRoom } from "../../core/policy/segment.mjs";
import { refuse } from "./refusal.mjs";

// 清单的每一节是一个段：写了段号的落那一段，空着节的当场领一个新号（预备段）。
// 收活只有一段：这一段之外的段只能记条目，交付要等它轮到。
export const sectionTarget = (ctx, item) => {
  const { one } = ctx;
  if (ctx.bySection.has(item.section)) return ctx.bySection.get(item.section);
  const title = String(item.sectionTitle ?? "").trim();
  let id;
  if (title) {
    if (!one.segments.some((seg) => seg.id === title))
      refuse("清单里写的 ## 段 " + title + " 账本里没有：新的一段写成空标题的 ## 段，submit 时领号");
    const home = one.segments.find((seg) => seg.id === title);
    if (home.closedAt !== null) refuse("段 " + title + " 已经关闭：新条目进不去，另开一段写");
    // 在审（或等判决）的段**照收新条目**：冻结管的是"手上那一份清单里列的条目"
    // 不能交付、不能撤回；新加的一条不在那一份里，它进的是下一份清单。
    // 以前把新条目也挡在外面，结果是每有一笔临时活就得多开一段。
    id = title;
  } else if (ctx.take && ![...ctx.bySection.values()].includes(ctx.take.id)) {
    // 空标题的第一节就是现在收活的那一段：草稿里它本来写着段号，
    // 手写一份没写号时按"手上那一段"理解，不然一条活都落不下去。
    // 前面已经认领过它的话，再一个空节就是新的一段。
    // 同样：手上这一段在审也照收新条目（它们进下一份清单）。
    id = ctx.take.id;
  } else {
    ctx.topNumber += 1;
    id = one.id + "." + ctx.topNumber;
    ctx.specs.push({ k: "segment.plan", s: one.id, segment: id });
  }
  // 一段装不下太多：段是被一起审的那一批，大到一次读不完，清单就没人真读。
  // 到了上限，新的一条另起一节（空标题的 ## 段），submit 时自己开下一段。
  const already = one.tasks.filter((task) => task.segment === id && task.status !== "dropped").length;
  const home = one.segments.find((seg) => seg.id === id);
  if (home && segmentRoom(one, home) && already >= SEGMENT_MAX)
    refuse(
      id + " 已经有 " + already + " 条（一段最多 " + SEGMENT_MAX + " 条）：这一条写在这一节之后另起一个空标题的 ## 段，submit 时直接开下一段；" +
        "段是审查的单位，大到一次读不完，清单就没人真读了",
    );
  ctx.bySection.set(item.section, id);
  return id;
};

// 先把各节对应的段定下来（该领号的先领）：条目按文件顺序落，而 改到下一段 依赖
// "下一段已经排好"，所以段的声明必须走在条目前面。每一节都排在队里——哪怕它只印着
// 历史条目（那一节对上的是已经关闭的段，从此不再认领"现在收活的那一段"）。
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
