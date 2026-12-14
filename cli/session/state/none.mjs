// cli/session/state/none.mjs：没有聚焦的档案时，那一句「去哪开一份」。
export function none(doc) {
  console.log(
    doc.sessions.length === 0
      ? "（还没有档案；deed open 开一份）"
      : "（没有聚焦的档案；deed session 列出已有档案，deed session S01 指定其中一份）",
  );
}