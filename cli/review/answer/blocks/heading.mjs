// cli/review/answer/blocks/heading.mjs：节标题——只认 每条的判定／补充／为什么，一级标题跳过，别的不认。
const HEADINGS = { "每条的判定": "results", 补充: "extra", 为什么: "why" };

export function heading(paper, line, at) {
  const hit = /^(#{1,6})\s*(.*)$/u.exec(line.trim());
  if (!hit) return false;
  if (hit[1].length === 1) return true;
  const where = HEADINGS[hit[2].trim()];
  if (where) {
    paper.section = where;
    return true;
  }
  paper.problems.push("第 " + at + " 行看不懂：不认「" + hit[2].trim() + "」这一节（只有 每条的判定／补充／为什么）");
  return true;
}