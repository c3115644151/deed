// cli/debug/axes.mjs：窗口的两条轴——按天、按版本。
// 它们只把算好的分桶印出来：调用、被拒、耗时。不带解释，不带评价。
import { ms, secs } from "./summary.mjs";

// 按天：只在窗口跨了不止一天时印。它答的是「这条修过以后还出现吗」。
export const dayLines = (rows) => {
  if (rows.length < 2) return [];
  const out = ["", "按天 · 调用 / 被拒 / p50"];
  for (const one of rows) {
    const sorted = [...one.ms].sort((a, b) => a - b);
    const p50 = sorted.length === 0 ? null : sorted[Math.floor((sorted.length - 1) / 2)];
    out.push("  " + one.day + "  " + String(one.calls).padStart(4) + " / " + String(one.fail).padStart(3) + " / " + secs(ms(p50)).padStart(7));
  }
  return out;
};

// 按版本：同一个数字（v）是一套代码。跨了几个版本，一眼看得出来。
export const versionLines = (rows) => {
  if (rows.length < 2) return [];
  const out = ["", "按版本 · 调用 / 被拒"];
  for (const one of rows) out.push("  " + one.version.padEnd(10) + String(one.calls).padStart(4) + " / " + String(one.fail).padStart(3));
  return out;
};
