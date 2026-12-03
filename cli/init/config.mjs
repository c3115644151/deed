// cli/init/config: 这一次 init 要收下的审查设置是哪一份——没写的开关沿用磁盘草稿或账本上的值。
// 它只算「收下什么、哪几格变了」，记不记账由 init 决定。
import { DEFAULT_CONFIG } from "../../lib/store.mjs";
import { sameJson } from "../session.mjs";

// 这一次没写的开关，就还是工作区原来那个：--force 不许悄悄清掉门。
// 值从磁盘上的草稿、账本、默认值里依次取。
export const configOf = (flags, ledger, disk, fail) => {
  const base = disk ?? ledger;
  const config = {
    gates: base?.gates ?? DEFAULT_CONFIG.gates,
    board: { port: Number(flags.port ?? base?.board?.port ?? DEFAULT_CONFIG.board.port) },
  };
  if (!Number.isInteger(config.board.port) || config.board.port < 0 || config.board.port > 65535)
    fail("端口要写成 0–65535 的整数：" + String(flags.port) + "；例如 --port 7317");
  // A ledger with no threshold yet has nothing to compare against: the first
  // init records the baseline, and every change after it has to say why.
  const changes = [];
  for (const key of ["gates", "board"]) {
    const from = ledger?.[key] ?? null;
    const to = config[key];
    if (sameJson(from, to)) continue;
    if (ledger && !flags.why) fail("改审查设置要写清为什么：--why \"…\"（这一改会进账本，谁都能看到）");
    changes.push({ key, from, to });
  }
  return { config, changes };
};
