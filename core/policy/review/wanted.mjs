// review/wanted: 这一段此刻在等什么——能不能判、还差什么（§17.3）。
//
// 审查没有门之后这里只剩一个问题：这一段有没有可判的东西。没有就不是「要审」，
// 也不是「免审」，它只是还没轮到（段里的活做完了，它自己就会关上）。
import { standing } from "./standing.mjs";

export const wanted = (session, segment, config) => {
  const one = standing(config, session, segment);
  if (!one.needed) return null;
  return one.judgeable ? "judgeable" : null;
};
