// policy/review/hand: 该谁审的那只手叫什么名字。
// 同一段的重审交给同一个审查者（它手上还留着上一份），期审每次一个新名字
// （它问的是另一个问题，不该带着上一期的结论）。
export const handOf = (key) =>
  "r-" + String(key).toLowerCase().replace(/[^a-z0-9]+/gu, "-").replace(/^-|-$/gu, "");
