// facts/review-state.mjs：一份审查结论（review.log 那一行、判决那一行）被作废的痕迹只从这里改。
// 作废不是删除：账本里的行留着，只是不再算数——所以这些痕迹本身就是事实。

export const voidIt = (review, at, by, why) => {
  review.voidedAt = at;
  review.voidedBy = by;
  if (why !== undefined) review.voidedWhy = why;
};

// 被新结论取代：旧的那份不再算数，也不再算「被推翻过」。
export const superseded = (review, at, byReviewId) => {
  review.voidedAt = at;
  review.supersededBy = byReviewId;
  review.overturned = false;
};

// 判词说它错了：留下推翻的痕迹（谁、为什么）。
export const overturnedBy = (review, at, by, why) => {
  review.voidedAt = at;
  review.voidedBy = by;
  review.voidedWhy = why;
  review.overturned = true;
};

export const supersede = (review, byReviewId) => {
  review.supersededBy = byReviewId;
};

export const overturn = (review, at, by) => {
  review.overturned = { at, by };
};

// 被后一份结论取代（不是推翻）：旧的作废，同时指出是谁取代了它。
export const replacedBy = (review, at, by, reviewId) => {
  review.voidedAt = at;
  review.voidedBy = by;
  review.supersededBy = reviewId;
};
