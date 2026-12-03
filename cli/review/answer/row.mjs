// cli/review/answer/row.mjs：一行判断怎么读——把「- T<号> 标题 达成／没达成：为什么／看不出：缺什么」拆成一条。
//
// 每一处错都只说自己这一行的问题；加行号、整批拒是 answer.mjs 与 submit 的事。
// 纯的：不读盘、不写盘、不印话。

// 行尾那个判断：取最后出现的那个记号。标题里也可能有「达成」，所以从后往前认，
// 同一个结尾先认更长的「没达成」——否则「没达成」会被读成「没 达成」。
const tailJudge = (body) => {
  let best = null;
  for (const mark of ["没达成", "看不出", "达成"]) {
    const at = body.lastIndexOf(mark);
    if (at < 0) continue;
    if (mark === "达成" && body[at - 1] === "没") continue;
    const end = at + mark.length;
    if (!best || end > best.end || (end === best.end && mark.length > best.mark.length)) best = { mark, at, end };
  }
  return best;
};

export const row = (line) => {
  const trimmed = line.trim().replace(/^[-*]\s+/u, "");
  const id = /^(T\d+)(?:\s+|$)/u.exec(trimmed);
  if (!id) return { problem: "每行要以「- T<号>」开头（系统预填了号和标题，别把它改掉）" };
  const body = trimmed.slice(id[0].length).trim();
  const tail = tailJudge(body);
  if (!tail) return { problem: "行尾没有判断：写 达成／没达成：为什么／看不出：缺什么" };
  const title = body.slice(0, tail.at).trim();
  const rest = body.slice(tail.end).trim();
  if (tail.mark === "达成") {
    if (rest) return { problem: "「达成」后面不要再写东西（要写理由就写「没达成：…」或「看不出：…」）" };
    return { id: id[1], verdict: "met", note: null, title };
  }
  const note = /^[：:]\s*(.+)$/u.exec(rest);
  if (!note) return { problem: "「" + tail.mark + "」要写成「" + tail.mark + "：为什么」" };
  return { id: id[1], verdict: tail.mark === "没达成" ? "unmet" : "unknown", note: note[1].trim(), title };
};
