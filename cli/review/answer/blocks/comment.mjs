// cli/review/answer/blocks/comment.mjs：<!-- … --> 那一块——跨行，进到 --> 为止。
export function skipComment(paper, line) {
  if (paper.inComment || line.trim().startsWith("<!--")) {
    paper.inComment = !line.includes("-->");
    return true;
  }
  return false;
}