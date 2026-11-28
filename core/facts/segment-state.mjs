// facts/segment-state.mjs：一段的状态只从这里改。
// 段的结论有两条来路（免审封存、审查判决），但它们改的是同一片字段，
// 所以「这一段落定了什么」只有这一个地方能答。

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
  segment.reviewedAt = at;
  segment.reviewedBy = by;
};

export const pass = (segment, at) => {
  segment.verdict = "pass";
  segment.judgedAt = at;
  segment.closedAt = at;
};

// 判决被推翻 / 结论被撤回：段重新开着，审查痕迹一律清空。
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

// 期审通过一个段：段的结论跟着期审一起落。
export const periodPass = (segment, at, by) => {
  segment.verdict = "pass";
  segment.judgedAt = at;
  segment.closedAt = at;
  segment.reviewAt = at;
  segment.reviewBy = by;
  segment.reviewVerdict = "pass";
};

// 判决不合格：段回到未判，把这次审查记成 fail，上一次的标准撤掉。
// 判词说这一段不算数了：结论全部撤掉，连同审查留下的痕迹。
export const unsettle = (segment, deep = false) => {
  segment.verdict = null;
  segment.judgedAt = null;
  segment.closedAt = null;
  segment.sealedByReview = null;
  segment.reviewVerdict = null;
  segment.reviewAt = null;
  segment.reviewBy = null;
  if (!deep) return;
  segment.reviewedAt = null;
  segment.reviewedBy = null;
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
