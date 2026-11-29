import { parse, ROOT, guard } from "../session.mjs";
import { checkHistoryLines, readCheckHistory } from "../debug/checks.mjs";
import { refusalLines } from "../debug/refusals.mjs";
import { groupOf, ms, secs, summarize } from "../debug/summary.mjs";
import { dayLines, versionLines } from "../debug/axes.mjs";
export default function debug(argv) {
  const { flags } = parse(argv, "debug");
  guard(() => {
    const days = Number(flags.days ?? 30);
    const window = Number.isFinite(days) && days > 0 ? days : 30;
    const { rows, verbs, absent, switches, refusals, codes, sites, days: byDayRows, versions, first, last } = summarize(ROOT, window);

    if (flags.json) {
      console.log(
        JSON.stringify(
          {
            window: { days: window, from: first, to: last, calls: rows.length },
            verbs: verbs.map((one) => ({
              verb: one.verb,
              group: groupOf(one.verb),
              calls: one.calls,
              codes: one.codes,
              rate: one.calls === 0 ? 0 : Number((one.fail / one.calls).toFixed(3)),
              p50: one.p50,
              p95: one.p95,
              last: one.last,
              switches: one.switches.map((s) => s.name),
              whys: one.whys,
            })),
            absentVerbs: absent,
            absentSwitches: switches,
            refusals: refusals.map(([why, n]) => ({ why, n })),
            refusalCodes: codes.map(([code, n]) => ({ code, n })),
            refusalSites: sites.map(([site, n]) => ({ site, n })),
            days: byDayRows,
            versions,
          },
          null,
          1,
        ),
      );
      return;
    }

    console.log("观察 · 最近 " + window + " 天 · " + rows.length + " 次调用 · " + (first ?? "—") + " 起");
    console.log("");
    console.log("动词 · 调用 · 退出码 · 耗时 · 用过的开关 · 最近一次");
    if (verbs.length === 0) console.log("  （窗口里没有调用）");
    for (const one of verbs) {
      const codes = one.codes.map((c) => (c.code === null ? "?" : c.code) + "×" + c.n).join(" ");
      console.log(
        "  " + one.verb.padEnd(9) + " " + String(one.calls).padStart(4) + "  " + (codes || "—").padEnd(10) +
          " p50 " + secs(ms(one.p50)).padStart(7) + " p95 " + secs(ms(one.p95)).padStart(7) + "  " +
          (one.switches.map((s) => s.name + "×" + s.n).join(" ") || "—"),
      );
    }

    console.log("");
    console.log("窗口内一次都没出现过的动词（" + absent.length + " 个）");
    for (const verb of absent) console.log("  " + verb.padEnd(9) + groupOf(verb));
    if (absent.length === 0) console.log("  （没有）");

    console.log("");
    console.log("窗口内一次都没出现过的开关（" + switches.length + " 个）");
    for (const one of switches) console.log("  " + (one.verb + " " + one.flag).padEnd(22));
    if (switches.length === 0) console.log("  （没有）");

    for (const line of [...dayLines(byDayRows), ...versionLines(versions)]) console.log(line);

    // 体检的历史：只在 --checks 时印，免得每次问「命令被怎么用」都带出一张体检表。
    if (flags.checks) for (const line of checkHistoryLines(readCheckHistory(ROOT, window))) console.log(line);

    if (codes.length > 0) {
      console.log("");
      console.log("被拒的类别（哪道闸在咬人）· 码 × 次数");
      for (const [code, n] of codes) console.log("  " + String(n).padStart(4) + " × " + code);
    }

    for (const line of refusalLines(codes, sites, refusals)) console.log(line);
  });
}
