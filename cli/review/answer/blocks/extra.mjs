// cli/review/answer/blocks/extra.mjs：补充与为什么——不认行的形状，只把这句话收进对应的那一块。
export function extra(paper, line) {
  const said = line.trim().replace(/^[-*]\s+/u, "").trim();
  ({ extra: paper.supplements, why: paper.why })[paper.section]?.push(said);
}