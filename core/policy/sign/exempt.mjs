// policy/sign/exempt: 没经过审查就结束的段。签收时要把它们摆出来，别让「跳过审查」变成没人知道。
//
// 第 51 版起没有「封存」这条命令：这一段有没有结论，看它有没有一份记录在账本上结论。
// 旧账本里 verdict === "exempt" 的行照旧算——那一段当年就是没让人看过。
import { reviewable } from "../review/gate.mjs";

export function exemptSegments(session) {
  if (!session) return [];
  return session.segments.filter(
    (one) => one.verdict === "exempt" || (one.verdict === null && one.reviewAt === null && reviewable(session, one)),
  );
}
