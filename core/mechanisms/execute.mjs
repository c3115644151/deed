// mechanisms/execute: 事件命中卡之后，宿主按卡上的执行器跑一次。
// 这一层只负责匹配、启用判断与失败隔离；插件返回什么由插件自己定。
import { MECHANISMS } from "./registry.mjs";
import { mechanismsFor } from "./dispatch.mjs";
import { loadExecutor } from "./executor.mjs";

export async function dispatchExecutors({
  doc,
  events,
  cards = MECHANISMS,
  enabled = null,
  ports = null,
  load = loadExecutor,
} = {}) {
  const hits = mechanismsFor(events, cards).filter((one) => !enabled || enabled.has(one.id));
  const results = [];
  for (const card of hits) {
    if (!card.executor) {
      results.push({ id: card.id, skipped: "no-executor" });
      continue;
    }
    try {
      const run = await load(card);
      results.push({ id: card.id, result: await run({ doc, card, events, ports }) });
    } catch (error) {
      results.push({ id: card.id, error: error?.message ?? String(error) });
    }
  }
  return results;
}
