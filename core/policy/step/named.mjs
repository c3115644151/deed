// policy/step/named: 不合格点名的条目——按 id 从账本里找回那几条（找不到的就不是这一期的事）。
export const namedOf = (session, review) =>
  (review?.rework ?? []).map((id) => session.tasks.find((one) => one.id === id)).filter(Boolean);
