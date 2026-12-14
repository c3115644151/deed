// cli/verbs/settings/change.mjs：一格新的值——账本里那一格的键、旧值、新值，外加印给人看的旧值/新值。
//
// 键与印出来的键不总相同——board.port 与 gates.commit 各自写进它们那一整个对象，
// 所以「已改」那一行印的是这一格自己那个数，不是整个对象。
import { fail } from "../../session.mjs";
import { configOf, KEYS, listOf } from "./config.mjs";

export const changeOf = (doc, key, raw) => {
  const now = configOf(doc);
  if (key === "team") {
    const to = String(raw).trim();
    if (to !== "solo" && to !== "team") return fail("team 只收 solo 或 team：" + raw + "（solo 是单人推进，team 是多 agent）");
    return { key, from: now.team, to, was: now.team, now: to };
  }
  if (key === "sign") {
    const to = String(raw).trim();
    if (to !== "user" && to !== "agent") return fail("sign 只收 user 或 agent：" + raw + "（user 是面板上人按，agent 是命令面过一次签收闸）");
    return { key, from: now.sign, to, was: now.sign, now: to };
  }
  if (key === "board.port") {
    const port = Number(String(raw).trim());
    if (!Number.isInteger(port) || port < 0 || port > 65535)
      return fail("board.port 要写成 0–65535 的整数：" + raw + "；例如 deed settings board.port 7317 --why \"为什么\"");
    return { key: "board", from: now.board, to: { ...now.board, port }, was: now.board.port, now: port };
  }
  if (key === "gates.commit") {
    const commit = listOf(raw, key);
    return { key: "gates", from: now.gates, to: { ...now.gates, commit }, was: now.gates.commit, now: commit };
  }
  if (key === "gates.check") {
    const check = listOf(raw, key);
    return { key: "gates", from: now.gates, to: { ...now.gates, check }, was: now.gates.check, now: check };
  }
  return fail(
    "没有这个设置：" + key + "\n" +
      "  能改的是：" + KEYS.join("、") + "\n" +
      '  例如：deed settings team solo --why "这个工作区就我一个人"',
  );
};
