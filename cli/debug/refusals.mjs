// cli/debug/refusals.mjs：被拒的两张表——按类别、按位置。
//
// 类别回答「哪一类不行」（not-now/not-here/…），位置回答「哪道闸在咬人」（哪个文件哪一行）。
// 两张表都只有数与名，没有解释：解释是读表的人的事。
export const refusalLines = (codes, sites, refusals) => {
  const out = [];
  if (sites.length > 0) {
    out.push("", "咬人的位置（哪个文件哪一行）· 次数");
    for (const one of sites) {
      const since = one.first ? " 起于 " + String(one.first).slice(0, 16).replace("T", " ") + (one.firstV ? " · " + one.firstV : "") : "";
      out.push("  " + String(one.n).padStart(4) + " × " + one.site + since);
    }
  }
  if (codes.length > 0) {
    out.push("", "被拒的类别（哪道闸在咬人）· 码 × 次数");
    for (const [code, n] of codes) out.push("  " + String(n).padStart(4) + " × " + code);
  }
  if (refusals.length > 0) {
    out.push("", "程序自己打出的那句话（非零退出时），按出现的次数");
    for (const [why, n] of refusals) out.push("  " + String(n).padStart(4) + " × " + why);
  }
  return out;
};
