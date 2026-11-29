// trace: how the command surface was actually invoked.
//
// 这里只记程序自己的量：时间、动词、退出码、耗时、开关名、程序打出的那句话。
// 不写解释、不写建议、不写判断。账本记工作区发生过的事实；这里记命令被调用过的事实。
// 落在 .deed/debug/，按月分文件、只追加、不进版本库、不进方案快照。

import fs from "node:fs";
import path from "node:path";

const DEED = ".deed";
const DIR = "debug";

const fileOf = (root, at) => path.join(root, DEED, DIR, at.slice(0, 7) + ".jsonl");

// 一次调用一行，只记能复核的量：时间、动词、退出码、耗时、用过的开关名、程序自己打出的那句话。
// 不写"成没成"这种解释——退出码是客观的，"ok" 是我在替读它的人下结论。
// 写不进去就算了：观察用的东西不该挡住一条正常命令。
export const trace = (root, entry) => {
  try {
    // 还没有 .deed 的地方（空目录、别人的仓库、只问一句 --print-agents）：
    // 拒绝就是拒绝，不留任何记号——观察层不许替谁建出一本账。
    if (!fs.existsSync(path.join(root, DEED))) return;
    const dir = path.join(root, DEED, DIR);
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(fileOf(root, entry.at), JSON.stringify(entry) + "\n", "utf8");
  } catch {
    /* 没有 .deed 的地方（空目录、别人的仓库）：不留记号。 */
  }
};

// 被拒的那一句由 fail() 放到这里，dispatcher 走完再取走：一次调用只写一行。
let lastRefusal = null;
// 一句话 + 一个码：话给人看，码给本文件末尾的统计看（哪道闸最常咬人）。
// site：这条规矩住在哪个文件（core/.../*.mjs:行）。类别不是位置——同一个 not-now
// 可能来自冻结、排队、已关闭三道闸，只有位置能分开它们。
export const refused = (why, code = "said", site = null) => {
  lastRefusal = { text: String(why).split("\n")[0].slice(0, 240), code, site };
};
export const takeRefusal = () => {
  const one = lastRefusal;
  lastRefusal = null;
  return one;
};

// 按天与按版本分桶：答的是"这条机制修过以后还出现吗"，不是"总共发生了什么"。
// 两样都只从行上的客观量算（at、v、code）——没有解释，也没有评价。
export const byDay = (rows) => {
  const out = new Map();
  for (const one of rows) {
    const day = String(one.at ?? "").slice(0, 10);
    if (!day) continue;
    if (!out.has(day)) out.set(day, { day, calls: 0, fail: 0, ms: [] });
    const row = out.get(day);
    row.calls += 1;
    if (one.code !== 0) row.fail += 1;
    if (typeof one.ms === "number") row.ms.push(one.ms);
  }
  return [...out.values()].sort((a, b) => (a.day < b.day ? -1 : 1));
};

export const byVersion = (rows) => {
  const out = new Map();
  for (const one of rows) {
    const v = String(one.v ?? "?");
    if (!out.has(v)) out.set(v, { version: v, calls: 0, fail: 0 });
    const row = out.get(v);
    row.calls += 1;
    if (one.code !== 0) row.fail += 1;
  }
  return [...out.values()].sort((a, b) => (a.version < b.version ? -1 : 1));
};

// 被拒的分布：按码数次数。它回答的是「这条规则在不在咬人」，不是「程序好不好」。
export const refusalCounts = (rows) => {
  const out = new Map();
  for (const one of rows) {
    const code = one?.refusal?.code;
    if (!code) continue;
    out.set(code, (out.get(code) ?? 0) + 1);
  }
  return [...out.entries()].sort((a, b) => b[1] - a[1]);
};

const monthOf = (at) => at.slice(0, 7);

// 窗口内的调用，按时间排。读不动的文件跳过：一行坏账不该让统计整页空着。
export function readTraces(root, days = 30) {
  const dir = path.join(root, DEED, DIR);
  let files = [];
  try {
    files = fs.readdirSync(dir).filter((one) => one.endsWith(".jsonl")).sort();
  } catch {
    return [];
  }
  const from = new Date(Date.now() - days * 86400000).toISOString();
  const out = [];
  for (const one of files) {
    let text = "";
    try {
      text = fs.readFileSync(path.join(dir, one), "utf8");
    } catch {
      continue;
    }
    for (const line of text.split("\n")) {
      if (line.trim() === "") continue;
      let row = null;
      try {
        row = JSON.parse(line);
      } catch {
        continue;
      }
      if (!row || typeof row.at !== "string" || row.at < from) continue;
      out.push(row);
    }
  }
  return out.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
}

const pick = (list, p) => {
  if (list.length === 0) return null;
  const at = Math.min(list.length - 1, Math.max(0, Math.round((list.length - 1) * p)));
  return list[at];
};

// 一个动词在窗口里的样子。switches 记的是**用过的开关名**，不是值。
export function byVerb(rows) {
  const seen = new Map();
  for (const row of rows) {
    const key = row.verb ?? "";
    if (!seen.has(key))
      seen.set(key, { verb: key, calls: 0, ok: 0, fail: 0, codes: new Map(), ms: [], whys: new Map(), switches: new Map(), last: null });
    const one = seen.get(key);
    one.calls += 1;
    const code = typeof row.code === "number" ? row.code : null;
    one.codes.set(code, (one.codes.get(code) ?? 0) + 1);
    if (code === 0) one.ok += 1;
    else one.fail += 1;
    if (typeof row.ms === "number") one.ms.push(row.ms);
    const said = row.refusal?.text ?? row.why;
    if (said) one.whys.set(said, (one.whys.get(said) ?? 0) + 1);
    for (const sw of row.switches ?? []) one.switches.set(sw, (one.switches.get(sw) ?? 0) + 1);
    one.last = row.at;
  }
  const out = [];
  for (const one of seen.values()) {
    const ms = [...one.ms].sort((a, b) => a - b);
    out.push({
      verb: one.verb,
      calls: one.calls,
      ok: one.ok,
      fail: one.fail,
      codes: [...one.codes.entries()].sort((a, b) => (a[0] ?? -1) - (b[0] ?? -1)).map(([code, n]) => ({ code, n })),
      rate: one.calls === 0 ? 0 : one.fail / one.calls,
      p50: pick(ms, 0.5),
      p95: pick(ms, 0.95),
      last: one.last,
      whys: [...one.whys.entries()].sort((a, b) => b[1] - a[1]).map(([why, n]) => ({ why, n })),
      switches: [...one.switches.entries()].sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ name, n })),
    });
  }
  return out.sort((a, b) => b.calls - a.calls || a.verb.localeCompare(b.verb));
}

// 按位置数一遍：哪一条规矩最常咬人。位置是「哪个文件哪一行」，不是类别——
// 同一个 not-now 可能来自三道闸，答「冻结还是排队」得看位置。
// 带上首次出现的时间：新规矩上线之后有没有立刻咬人，看这一列就够（不用去翻整段窗口）。
// rows 假定已按时间排好（readTraces 排过），所以第一次遇到的那一行就是它最早的面貌。
export const siteCounts = (rows) => {
  const seen = new Map();
  for (const row of rows) {
    const site = row.refusal?.site;
    if (!site) continue;
    const one = seen.get(site);
    if (one) {
      one.n += 1;
      one.last = row.at ?? one.last;
      continue;
    }
    // 首次出现连同那一行的版本：它答的是「哪一版开始有这条规矩」。
    seen.set(site, { site, n: 1, first: row.at ?? null, firstV: row.v ?? null, last: row.at ?? null });
  }
  return [...seen.values()].sort((a, b) => b.n - a.n || String(a.site).localeCompare(String(b.site)));
};
