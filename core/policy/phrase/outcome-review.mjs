// policy/phrase/outcome-review：一段审查结论该怎么念。
// 它是最长的一类：作者要照着改，所以「为什么没过」与逐条判定都得念出来。
const clip = (text, max) => {
  const one = String(text ?? "").replace(/\s+/gu, " ").trim();
  return one.length > max ? one.slice(0, max) + "…" : one;
};

const scopeOf = (row) =>
  ({ period: "整期", session: "整期" })[row.scope] ?? String(row.segment ?? row.s ?? "");

const resultsOf = (row) => {
  const results = row.results ?? [];
  if (results.length === 0) return [];
  const missed = results.filter((one) => one.verdict !== "met");
  return [
    "  逐条 " + results.length + " · 达成 " + (results.length - missed.length) + " · 未达成 " + missed.length +
      (row.resultsAll ? " · 全数已判" : ""),
    ...missed.map((one) => "    " + one.id + " · " + one.verdict + (one.note ? " · " + clip(one.note, 600) : "")),
  ];
};

const VERDICT = { pass: "通过", fail: "不合格", skip: "跳过" };

export const reviewOutcome = (row) => [
  "审查结论 · " + scopeOf(row) + " · " + (VERDICT[row.verdict] ?? String(row.verdict ?? "")) +
    (row.verdict === "fail" && (row.rework ?? []).length > 0 ? " · 退回 " + row.rework.join(" ") : ""),
  ...(row.why ? ["  为什么：" + clip(row.why, 600)] : []),
  ...resultsOf(row),
  ...(row.findings ?? []).map((one) => "  发现 · " + clip(one, 600)),
  ...(row.brief ? ["  清单 · " + row.brief] : []),
];
