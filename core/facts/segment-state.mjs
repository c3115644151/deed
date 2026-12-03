// facts/segment-state.mjs：一段的结论与判决只从这里改。
// 含义第 51 版以前，段的关闭跟着「免审封存/判决」这两个事件走——这些行就是这么写的，
// 按当时的样子读（函数里的 closedAt 只为它们留着）。
// 第 51 版起段由「还有没有活挂着」算出来（facts/segment.mjs 的 settleSegments），
// 重放每读一行就覆盖一次，这里的写入对它们不起作用。

export const plan = (segment, at, id) => {
  if (id !== undefined) segment.id = id;
  segment.plannedAt = at;
};

// 免审封存：没有人看过，结论单记成 exempt，附言留在上面。
export const seal = (segment, at, by, why) => {
  segment.verdict = "exempt";
  segment.judgedAt = at;
  segment.closedAt = at;
  segment.sealedBy = by;
  segment.sealedWhy = why;
};

// 段审通过。
// 判决说这一段通过：结论落成 pass，判决人与时间留下（这一段随后由处理它的那条路关掉）。
export const reviewedPass = (segment, at, by) => {
  segment.verdict = "pass";
  // 与 reviewed() 写同一套字段：一段「审查过了」只有一个说法，
  // 原来这里另写 reviewedAt/reviewedBy，于是重开之后 reviewAt 清了、reviewedAt 还留着残影。
  segment.reviewAt = at;
  segment.reviewBy = by;
  segment.reviewVerdict = "pass";
};

export const pass = (segment, at) => {
  segment.verdict = "pass";
  segment.judgedAt = at;
  segment.closedAt = at;
};

// 判决被推翻 / 结论被撤回：审查痕迹一律清空。第 50 版以前这里也把段重新打开
// （那几版段的开合跟着事件走）；第 50 版起重放当场就会按活重算，这两行只为旧行留着。
export const reopen = (segment) => {
  segment.reviewVerdict = null;
  segment.reviewAt = null;
  segment.reviewBy = null;
  segment.verdict = null;
  segment.judgedAt = null;
  segment.closedAt = null;
};

// 审查结论落地（还没判决）。
export const reviewed = (segment, at, by, verdict) => {
  segment.reviewAt = at;
  segment.reviewBy = by;
  segment.reviewVerdict = verdict;
};

// 判决不合格：段回到未判，把这次审查记成 fail，上一次的标准撤掉。
// 判词说这一段不算数了：结论全部撤掉，连同审查留下的痕迹。
export const unsettle = (segment) => {
  segment.verdict = null;
  segment.judgedAt = null;
  segment.closedAt = null;
  segment.sealedByReview = null;
  segment.reviewVerdict = null;
  segment.reviewAt = null;
  segment.reviewBy = null;
};

// 只清结论，不动审查痕迹（推翻一个早已过期的结论时用）。
export const reopenOnly = (segment) => {
  segment.verdict = null;
  segment.judgedAt = null;
  segment.closedAt = null;
};

// 判决通过一个段：判词与时间落上，段关掉。
// 判决说这一段通过（段审）：结论落成 pass，同时记下是谁判的。
export const passByJudgement = (segment, at, by) => {
  segment.verdict = "pass";
  segment.judgedAt = at;
  segment.closedAt = at;
  segment.reviewAt = at;
  segment.reviewBy = by;
  segment.reviewVerdict = "pass";
};

export const judged = (segment, at, by) => {
  segment.judgedAt = at;
  segment.judgedBy = by;
  segment.closedAt = at;
};

export const judgedFail = (segment, at, by, touch = false) => {
  segment.verdict = null;
  segment.judgedAt = null;
  segment.closedAt = null;
  segment.reviewAt = at;
  segment.reviewBy = by;
  segment.reviewVerdict = "fail";
  segment.sealedByReview = null;
  if (touch) segment.touchedAt = at;
};
