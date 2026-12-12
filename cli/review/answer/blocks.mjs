// cli/review/answer/blocks.mjs：逐行走一遍结论文件——认标题、跳注释、把行分进头／每条的判定／补充／为什么。
//
// 纯的：不读盘、不写盘、不印话。一行怎么判在 answer/row；整份拼装与「结论没写」在 answer.mjs。

import { row } from "./row.mjs";

const VERDICT = { 通过: "pass", 不通过: "fail", 跳过: "skip" };
const HEADINGS = { "每条的判定": "results", 补充: "extra", 为什么: "why" };

export function readBlocks(text) {
  const problems = [];
  const rows = [];
  const supplements = [];
  const why = [];
  const into = { extra: supplements, why };
  let verdict = null;
  let verdictLine = null;
  let section = "head";
  let inComment = false;
  const lines = String(text ?? "").replace(/^\uFEFF/u, "").split(/\r?\n/u);
  for (const [index, raw] of lines.entries()) {
    const at = index + 1;
    const line = raw.replace(/\s+$/u, "");
    if (line.trim() === "") continue;
    if (inComment || line.trim().startsWith("<!--")) {
      inComment = !line.includes("-->");
      continue;
    }
    const heading = /^(#{1,6})\s*(.*)$/u.exec(line.trim());
    if (heading) {
      if (heading[1].length === 1) continue;
      const where = HEADINGS[heading[2].trim()];
      if (where) {
        section = where;
        continue;
      }
      problems.push("第 " + at + " 行看不懂：不认「" + heading[2].trim() + "」这一节（只有 每条的判定／补充／为什么）");
      continue;
    }
    if (section === "head") {
      if (/^结论\s*[：:]\s*$/u.test(line.trim())) {
        problems.push("第 " + at + " 行：结论还没写——后面补上 通过／不通过／跳过");
        continue;
      }
      const said = /^结论\s*[：:]\s*(通过|不通过|跳过)\s*$/u.exec(line.trim());
      if (said && verdict !== null) {
        problems.push("第 " + at + " 行：结论写了不止一遍（第 " + verdictLine + " 行已经写过）");
        continue;
      }
      if (said) {
        verdict = VERDICT[said[1]];
        verdictLine = at;
        continue;
      }
      problems.push("第 " + at + " 行看不懂：" + line.trim());
      continue;
    }
    if (section === "results") {
      // 跳过 = 这次不判：逐条判定既不要求也不收（结论是「不判」，不是「都达成」）。
      if (verdict === "skip") continue;
      const one = row(line);
      if (one.problem) {
        problems.push("第 " + at + " 行" + one.problem);
        continue;
      }
      rows.push({ ...one, at });
      continue;
    }
    const said = line.trim().replace(/^[-*]\s+/u, "").trim();
    into[section]?.push(said);
  }
  return { verdict, verdictLine, rows, supplements, why, problems };
}
