// mechanisms/registry: 机制注册表。每条机制是一张 JSON 卡：它是哪一层、依赖谁、独占什么、怎么退化。
// 卡不是装饰：装配时按 requires 排序，停用时按依赖闭包报出受影响者。
// 内核（账本、重放、写入闸、插件宿主、节点词汇、端口）不在表里。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const CARD_DIR = path.join(HERE, "cards");

const externalDirs = () =>
  (process.env.DEED_MECHANISMS ?? "")
    .split(path.delimiter)
    .map((one) => one.trim())
    .filter(Boolean);

export function readCards(dir, source) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const name of fs.readdirSync(dir).sort()) {
    if (!name.endsWith(".json")) continue;
    const file = path.join(dir, name);
    let card;
    try {
      card = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch (error) {
      throw new Error("机制卡读不动：" + file + "：" + error.message);
    }
    if (typeof card?.id !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(card.id))
      throw new Error("机制卡 id 要写成 kebab-case：" + file);
    out.push({ ...card, source });
  }
  return out;
}

export function loadCards({ builtin = CARD_DIR, external = externalDirs() } = {}) {
  const cards = readCards(builtin, "builtin");
  for (const dir of external) cards.push(...readCards(dir, dir));
  const seen = new Set();
  for (const card of cards) {
    if (seen.has(card.id)) throw new Error("机制 id 重复：" + card.id);
    seen.add(card.id);
  }
  return cards;
}

export const MECHANISMS = loadCards();

export function mechanismById(id) {
  return MECHANISMS.find((one) => one.id === id) ?? null;
}
