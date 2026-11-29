// cli/debug/summary.mjs：观察层的账怎么算——窗口内每个动词的调用/退出码/耗时/开关，以及没出现过的。
// 它只读 .deed/debug/*.jsonl 的行，不判断好坏：说的是量，不是评价。
import { GROUPS, SPEC } from "../spec.mjs";
import { byDay, byVerb, byVersion, readTraces, refusalCounts, siteCounts } from "../trace.mjs";

const ms = (one) => (one === null || one === undefined ? null : one);
const round = (one) => (one === null ? "—" : String(one));
const secs = (one) => (one === null ? "—" : one < 1000 ? one + "ms" : (one / 1000).toFixed(1) + "s");

const groupOf = (verb) => GROUPS.find((one) => one.verbs.includes(verb))?.title ?? "";

// SPEC 里有、窗口内一次都没出现过。这是量出来的，不是想出来的。
const absentVerbs = (rows) => {
  const seen = new Set(rows.map((one) => one.verb));
  return Object.keys(SPEC).filter((one) => !seen.has(one) && one !== "debug");
};

const absentSwitches = (rows) => {
  const used = new Set(rows.flatMap((one) => one.switches ?? []));
  const out = [];
  for (const [verb, spec] of Object.entries(SPEC))
    for (const flag of spec.flags ?? []) if (!used.has("--" + flag)) out.push({ verb, flag: "--" + flag });
  return out;
};


export function summarize(ROOT, window) {
  const rows = readTraces(ROOT, window);
  const verbs = byVerb(rows);
  const absent = absentVerbs(rows);
  const switches = absentSwitches(rows);
  const whys = new Map();
  for (const one of verbs) for (const w of one.whys) whys.set(w.why, (whys.get(w.why) ?? 0) + w.n);
  const refusals = [...whys.entries()].sort((a, b) => b[1] - a[1]);
  // 按码数一遍：哪一类「不行」在这段时间里最常发生。它答的是「这条规则在不在咬人」，
  // 不是「程序好不好」——所以这里只有码和次数，没有解释。
  const codes = refusalCounts(rows);
  const sites = siteCounts(rows);
  // 时间与版本两条轴：同一句拒绝跨了哪几个构建，报表里看得出来。
  const days = byDay(rows);
  const versions = byVersion(rows);
  const first = rows[0]?.at ?? null;
  const last = rows[rows.length - 1]?.at ?? null;
  return { rows, verbs, absent, switches, refusals, codes, sites, days, versions, first, last };
}

export { ms, round, secs, groupOf };
