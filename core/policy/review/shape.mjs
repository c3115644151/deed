// policy/review/shape：一份结论的逐条判定立不立得住——只回答这一个问题。
//
// 为什么它非在判断层不可：重放要拿它拒掉不成立的行，命令面要拿它在写之前拒掉同一种结论。
// 两边各写一份时（今天之前就是这样），句子会漂：一处说「在结论文件里逐条写」，
// 另一处说「清单里判定沿用那一节可以不写」，用户看到的是同一条规则的两张脸。
//
// 只读事实、不印字：话由调用方说（重放 noway、命令 refuse）。
import { settledSince } from "./settled-result.mjs";

const open = (one) => one.status !== "dropped" && one.status !== "deferred";

// 这一判还要覆盖谁：这一段里没放弃、没延后、且（清单在的时候）在清单上的条目。
// 清单外新加的条目属于下一份清单，不在这里追。
const owed = ({ session, inScope, sheet }) =>
  inScope.filter(open).filter((one) => sheet === null || sheet.has(one.id));

// 结论读不读得动的前一问：卷子上还有没有没交付的条目。
// （判一个还有活没交的段，等于让审查者回答一份没有答案的卷子。）
export const undelivered = ({ subject, inScope, sheet = null }) => {
  const waiting = inScope.filter((one) => one.status === "todo").filter((one) => sheet === null || sheet.has(one.id));
  if (waiting.length === 0) return { ok: true };
  return {
    ok: false,
    code: "too-early",
    why: subject + " 还有没交付的（" + waiting.map((one) => one.id).join("、") + "）：结论只能落在交付之后",
  };
};

export const resultsShape = ({ session, verdict, results, inScope, sheet = null, rework = null }) => {
  // 跳过不是一种判断：它不要求逐条判定，也不改任何任务状态。
  if (verdict === "skip") return { ok: true };
  const judged = new Set(results.map((one) => one.id));
  // 沿用的判定也算数：这一条自上次判定以来没动过，那一判还是对它下的。
  const bare = owed({ session, inScope, sheet })
    .filter((one) => !judged.has(one.id))
    .filter((one) => settledSince(session, one) === null)
    .map((one) => one.id);
  if (bare.length > 0)
    return {
      ok: false,
      code: "too-early",
      why:
        (verdict === "pass" ? "pass " : "不合格") +
        "要每条都判过：" + bare.join("、") + " 还没有判定（在结论文件里逐条写；" +
        "清单里「判定沿用」那一节可以不写）",
    };
  if (verdict !== "fail") return { ok: true };
  // 旧账本（含义第 52 版以前）把要退回的条目单独写在 rework 里：那几个必须是 unmet。
  if (rework !== null) {
    const judgedAs = new Map(results.map((one) => [one.id, one.verdict]));
    const missing = rework.filter((one) => judgedAs.get(one) !== "unmet");
    if (missing.length > 0)
      return { ok: false, code: "too-early", why: "退回的条目要判成 unmet：" + missing.join("、") + " 的判定不是 unmet" };
    return { ok: true };
  }
  // 第 52 版起：要退回的那几条由 unmet 的条目推出来，没有一条 unmet 就不算不合格。
  if (!results.some((one) => one.verdict === "unmet"))
    return { ok: false, code: "too-early", why: "不合格至少要有一条判成 unmet：要退回的条目由没达成的那些推出来" };
  return { ok: true };
};
