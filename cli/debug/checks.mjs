// cli/debug/checks.mjs：体检的历史——每一跑一次的逐条判定，按条数出「红了多久」。
//
// 它只读 .deed/tmp/checks.jsonl（deed check 写的），不解释高低：谁红了几次、最近一次看见它是红的
// 都是账上数得出来的量。答的是「这条红了多久」「修过以后还红不红」，不是「这条重要不重要」。
import fs from "node:fs";
import path from "node:path";

export const readCheckHistory = (root, days = 30) => {
  const file = path.join(root, ".deed", "tmp", "checks.jsonl");
  let text = "";
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    return [];
  }
  const from = new Date(Date.now() - days * 86400000).toISOString();
  const out = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    let row = null;
    try {
      row = JSON.parse(line);
    } catch {
      continue;
    }
    if (!row || typeof row.at !== "string" || row.at < from) continue;
    out.push(row);
  }
  return out.sort((a, b) => (a.at < b.at ? -1 : 1));
};

// 一条一条地数：跑过几次、红过几次、最近一次红是什么时候。
export const perCheck = (runs) => {
  const seen = new Map();
  for (const run of runs) {
    for (const one of run.rows ?? []) {
      if (!seen.has(one.id)) seen.set(one.id, { id: one.id, seen: 0, red: 0, lastRed: null, last: null });
      const row = seen.get(one.id);
      row.seen += 1;
      row.last = run.at;
      if (one.verdict === "fail") {
        row.red += 1;
        row.lastRed = run.at;
      }
    }
  }
  // 红的排前面：这张表是给人看「该先修哪一条」的。
  return [...seen.values()].sort((a, b) => b.red - a.red || (a.id < b.id ? -1 : 1));
};

// 印法也在这一处：哪一条红过几次、最近一次是什么时候。红了排前面——它是给人看「先修哪条」的。
export const checkHistoryLines = (runs) => {
  const rows = perCheck(runs);
  const out = ["", "体检历史 · " + runs.length + " 次"];
  if (rows.length === 0) return [...out, "  （这段窗口里没有体检记录）"];
  for (const one of rows) {
    const last = one.lastRed ? " · 最近一次红 " + one.lastRed.slice(0, 16).replace("T", " ") : "";
    out.push("  " + one.id.padEnd(14) + "红 " + String(one.red).padStart(2) + " / " + String(one.seen).padStart(2) + last);
  }
  return out;
};
