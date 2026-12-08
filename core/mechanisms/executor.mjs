// mechanisms/executor: 机制卡携带的执行器。清单只声明；执行器由卡指向的模块提供。
// 内置卡的执行器仍在核心代码；外部卡可以用 `executor.module` 带自己的决定函数。
import path from "node:path";
import { pathToFileURL } from "node:url";
import { CARD_DIR } from "./registry.mjs";

const cache = new Map();

const sourceDirOf = (card) => (card.source === "builtin" ? path.join(CARD_DIR, "..") : card.source);

export async function loadExecutor(card) {
  const declared = card?.executor;
  if (!declared) throw new Error("这条机制没有执行器：" + (card?.id ?? "(无 id)"));
  if (typeof declared.module !== "string" || declared.module.trim() === "")
    throw new Error("执行器要指向一个模块：" + card.id);
  const dir = sourceDirOf(card);
  const file = path.resolve(dir, declared.module);
  const inside = path.relative(dir, file);
  if (inside.startsWith("..") || path.isAbsolute(inside))
    throw new Error("执行器必须在机制目录内：" + card.id);
  const exportName = declared.export ?? "decide";
  const key = file + "#" + exportName;
  if (!cache.has(key)) {
    let mod;
    try {
      mod = await import(pathToFileURL(file).href);
    } catch (error) {
      throw new Error("执行器读不动：" + file + "：" + error.message);
    }
    if (typeof mod[exportName] !== "function")
      throw new Error("执行器没有导出 " + exportName + "：" + file);
    cache.set(key, mod[exportName]);
  }
  return cache.get(key);
}

export async function executeMechanism({ card, doc, input = null }) {
  const run = await loadExecutor(card);
  return run({ doc, card, input: input ?? {} });
}
