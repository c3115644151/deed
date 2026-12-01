// policy/review/sheet-now: 这一段此刻能不能出一份新清单。
//
// 四个问题（有没有可判的、结论还立不立、要不要审、还有没有没交的条目）都在
// standing 里算过一次，这里只把它们排成"先问哪一句、不能出时说什么"。
// 从前这一层自己把四个判断各调一遍，面板闸与"谁该起审查者"也各调一遍，
// 于是同一段在屏上说"要审"、按下去却被拒。
import { standing } from "./standing.mjs";
import { unjudgedIn } from "../gates/judgement.mjs";

export const sheetNow = (config, session, segment) => {
  const one = standing(config, session, segment);
  if (!one.judgeable)
    return { ok: false, why: segment.id + " 没有交付，也没有在案结论：这一段不用审，直接封" };
  // 结论在案、判的还是现在这份内容：再出一份只会在同一批字节上判第二遍。
  // 但段里若还有「通过之后才加进来、一份结论都没判过」的条目，那就要一份新的，只判它们
  // （D11：那些活没判过，判决就不该落）。
  const behind = unjudgedIn(session, segment);
  if (one.stands && behind.length === 0)
    return { ok: false, why: segment.id + " 审查通过了、结论还立着：等你判决，不再出清单" };
  if (!one.needed)
    return { ok: false, why: segment.id + " 没有新改动要审（改动全落在免审路径）：它的结局是封存，不是一份没人答的卷子" };
  // 还有没交的条目：清单上写的东西还没成形，出了也是旧的。
  if (one.todo > 0)
    return { ok: false, why: segment.id + " 还有没交付的条目：清单等交付完再出" };
  // 出清单要有理由：自上一份结论以来，这一段真的变过。少了这一条，一次不合格之后
  // 会立刻再出一份清单——判的是同一批字节、同一个问题，作者被一次次叫醒而没人改过东西。
  // 段里有没判过的条目本身就是那个理由，所以那一情形放行。
  if (one.review && !one.moved && behind.length === 0)
    return { ok: false, why: segment.id + " 自上一份结论以来没动过：先动手改，再出清单" };
  return { ok: true, why: "" };
};
