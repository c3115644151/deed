// facts/lookup: 按号取一条，取不到就说清哪一刻没有——两种条目共用这一处，
// 免得「找不到」的措辞和口径各写一遍（这一对本来就被同形体检查抓过一次）。
import { noway } from "./errors.mjs";

export const mustFind = (list, id, what) => {
  const found = list.find((one) => one.id === id);
  if (!found) noway(`这个会话里没有${what}：${id}`);
  return found;
};
