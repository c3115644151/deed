// policy/review/state: 这一段现在处于哪种审查状态——结论记录在账本上、缺了、免审、没有可判的。
// 结论记录在账本上优先于"要不要审"：审查者发现了问题，不因为一条 glob 就被忽略。
// 以前这里还有一格「旧了」：判过之后文件又动了，结论就不算。文件一直在变，
// 那一格等于永远在说"要重审"，而审查期间这一段本来是冻的——它不存在了。
//
// 事实由 standing 一次算清，这里只决定"显示成哪个词"。
import { standing } from "./standing.mjs";

export function reviewState(config, session, segment) {
  const one = standing(config, session, segment);
  if (one.verdict === "fail") return "fail";
  // 跳过是审查者看过之后的选择：它不是 pass，也不再催一份新清单。
  if (one.verdict === "skip") return "skip";
  // 没有可判的东西：这一段不用审（旧账本里封存过的结论读成 exempt）。
  if (!one.judgeable) return one.verdict === "pass" ? "pass" : "exempt";
  if (one.empty) return "empty";
  return one.verdict === "pass" ? "pass" : "missing";
}
