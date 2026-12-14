// cli/review/answer/blocks/head.mjs：头里只有一条结论——通过／不通过／跳过，写两遍也算错。
const VERDICT = { 通过: "pass", 不通过: "fail", 跳过: "skip" };

export function head(paper, line, at) {
  if (/^结论\s*[：:]\s*$/u.test(line.trim())) {
    paper.problems.push("第 " + at + " 行：结论还没写——后面补上 通过／不通过／跳过");
    return;
  }
  const said = /^结论\s*[：:]\s*(通过|不通过|跳过)\s*$/u.exec(line.trim());
  if (said && paper.conclusion !== null) {
    paper.problems.push("第 " + at + " 行：结论写了不止一遍（第 " + paper.verdictLine + " 行已经写过）");
    return;
  }
  if (said) {
    paper.conclusion = VERDICT[said[1]];
    paper.verdictLine = at;
    return;
  }
  paper.problems.push("第 " + at + " 行看不懂：" + line.trim());
}