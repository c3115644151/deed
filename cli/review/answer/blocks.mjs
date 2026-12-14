// cli/review/answer/blocks.mjs：逐行走一遍结论文件——认标题、跳注释、把行分进头／每条的判定／补充／为什么。
//
// 纯的：不读盘、不写盘、不印话。一行怎么判在 answer/row；整份拼装与「结论没写」在 answer.mjs。
// 一行归哪一块各在 blocks/*.mjs（注释、节标题、结论行、判定、补充）；这个文件只按顺序问一遍。
import { skipComment } from "./blocks/comment.mjs";
import { heading } from "./blocks/heading.mjs";
import { head } from "./blocks/head.mjs";
import { results } from "./blocks/results.mjs";
import { extra } from "./blocks/extra.mjs";

export function readBlocks(text) {
  const paper = {
    problems: [],
    rows: [],
    supplements: [],
    why: [],
    conclusion: null,
    verdictLine: null,
    section: "head",
    inComment: false,
  };
  const lines = String(text ?? "").replace(/^\uFEFF/u, "").split(/\r?\n/u);
  for (const [index, raw] of lines.entries()) {
    const at = index + 1;
    const line = raw.replace(/\s+$/u, "");
    if (line.trim() === "") continue;
    if (skipComment(paper, line)) continue;
    if (heading(paper, line, at)) continue;
    if (paper.section === "head") {
      head(paper, line, at);
      continue;
    }
    if (paper.section === "results") {
      results(paper, line, at);
      continue;
    }
    extra(paper, line);
  }
  return {
    conclusion: paper.conclusion,
    verdictLine: paper.verdictLine,
    rows: paper.rows,
    supplements: paper.supplements,
    why: paper.why,
    problems: paper.problems,
  };
}