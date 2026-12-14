// cli/review/answer/blocks/results.mjs：每条的判定——一行一条，形状在 answer/row，这里只管收与不收。
import { row } from "../row.mjs";

// 跳过 = 这次不判：逐条判定既不要求也不收（结论是「不判」，不是「都达成」）。
export function results(paper, line, at) {
  if (paper.conclusion === "skip") return;
  const one = row(line);
  if (one.problem) {
    paper.problems.push("第 " + at + " 行" + one.problem);
    return;
  }
  paper.rows.push({ ...one, at });
}