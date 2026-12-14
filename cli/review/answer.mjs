// cli/review/answer.mjs
// 结论文件读成什么：四种机械写法——结论一行、每条的判定、补充、为什么。
// 写错了不猜：每一处给出行号，由 submit 整批拒。
//
// 纯的：不读盘、不写盘、不印话。文件文本由 verb 读进来；一行怎么判在 answer/row，
// 逐行怎么走、四块怎么收在 answer/blocks，这里只拼装并补整份的错误。

import { readBlocks } from "./answer/blocks.mjs";

export function parseAnswer(text) {
  const blocks = readBlocks(text);
  if (blocks.conclusion === null) blocks.problems.push("文件里没有「结论：通过／不通过／跳过」这一行");
  const seen = new Set();
  for (const one of blocks.rows) {
    if (seen.has(one.id)) blocks.problems.push("第 " + one.at + " 行：" + one.id + " 判了两次（一条标准只有一个判定）");
    seen.add(one.id);
  }
  return {
    conclusion: blocks.conclusion,
    verdictLine: blocks.verdictLine,
    rows: blocks.rows,
    supplements: blocks.supplements,
    why: blocks.why.join(" ").trim(),
    problems: blocks.problems,
  };
}