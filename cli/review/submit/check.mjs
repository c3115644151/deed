// cli/review/submit/check.mjs：读结论文件、解析、逐条对账，把问题拼成一句人话（整批拒）。
//
// 纯的：不读盘、不写盘、不印话。文件由 verb 传进来的 read 读；判定只在这里做。

import { parseAnswer } from "../answer.mjs";
import { refuse } from "../refusal.mjs";

const lineProblems = (problems) =>
  "结论文件里写错了 " + problems.length + " 处，整批不落：\n  " + problems.join("\n  ");

export const checkAnswer = ({ session, seg, onSheet, file, read }) => {
  const said = parseAnswer(read(file));
  if (said.problems.length > 0) refuse(lineProblems(said.problems));

  // 判定只认这一段的条目，而且只认这一份清单上列着的那些。
  for (const one of said.rows) {
    const task = session.tasks.find((candidate) => candidate.id === one.id);
    if (!task) said.problems.push("第 " + one.at + " 行：" + session.id + " 里没有 " + one.id);
    else if (task.segment !== seg.id)
      said.problems.push("第 " + one.at + " 行：" + one.id + " 不在段 " + seg.id + " 里（它在 " + task.segment + "）");
    else if (onSheet && !onSheet.has(one.id))
      said.problems.push("第 " + one.at + " 行：" + one.id + " 不在这一份清单上（它进下一份）");
  }
  if (said.problems.length > 0) refuse(lineProblems(said.problems));

  const results = said.rows.map((one) => ({ id: one.id, verdict: one.verdict, note: one.note }));
  // 文档里的结论要对得上每条的判定：通过要求每条达成；不通过至少要有一条没达成。
  if (said.conclusion === "pass") {
    const off = said.rows.filter((one) => one.verdict !== "met");
    if (off.length > 0)
      refuse(lineProblems(off.map((one) => "第 " + one.at + " 行：" + one.id + " 不是达成——通过要求每条达成")));
  }
  if (said.conclusion === "fail" && !said.rows.some((one) => one.verdict === "unmet"))
    refuse(lineProblems(["第 " + said.verdictLine + " 行：结论是不通过，但每条的判定里没有一条「没达成」"]));
  // 跳过与不通过都要有一句为什么；通过可以用补充说话。
  if ((said.conclusion === "fail" || said.conclusion === "skip") && !said.why)
    refuse(lineProblems(["「为什么」里要写一句：结论是" + (said.conclusion === "skip" ? "跳过" : "不通过") + "时，这句话是别人接着做的依据"]));
  return { said, results };
};