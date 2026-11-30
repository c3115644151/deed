// review/wanted: 这一段按审查设置该等什么——免审等封存、要审等清单、有活却一条没交等封存。
//
// 它回答的是「审查这一侧要它交什么」，与 reviewState 的 empty 是同一个判断；
// 事实由 standing 一次算清，这里只把它们排成三个词。
import { standing } from "./standing.mjs";

export const wanted = (session, segment, config) => {
  const one = standing(config, session, segment);
  if (!one.needed) return "exempt";
  if (one.judgeable) return "review";
  return one.empty ? "empty" : null;
};
