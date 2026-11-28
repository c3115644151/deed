// facts/task-state.mjs：一条条目的状态只从这里改。
// 为什么集中：条目的 status/evidence/segment/touchedAt 会被五种事件碰（交付、撤回、改到下一段、
// 段的结论、判决）。散在五个处理器里时，「一条条目现在是什么状态」就没有一个地方能读全。
// 这里只写字段、不判断该不该——判断在 core/policy/task-state 的调用方（处理器）里。

export const touch = (task, at) => {
  task.touchedAt = at;
};

export const markDone = (task, at) => {
  task.status = "done";
  task.touchedAt = at;
};

// 撤回一条交付：还留着别的交付记录就是做完，否则退回未做。
export const markUndone = (task, at) => {
  task.status = task.evidence.length > 0 ? "done" : "todo";
  task.touchedAt = at;
};

// 退回未做（清单被撤回时用）：交付记录一并清掉，理由是它本来就没成立过。
export const backToTodo = (task) => {
  task.status = "todo";
  task.evidence = [];
  task.deferredWhy = null;
};

// 延后/放弃过的条目被撤回：回到未做，理由清掉（理由属于那一次延后）。
export const reviveToTodo = (task, at) => {
  task.status = "todo";
  task.deferredWhy = null;
  task.touchedAt = at;
};

export const park = (task, status, why, at) => {
  task.status = status;
  task.deferredWhy = why;
  task.touchedAt = at;
};

export const moveTo = (task, segmentId, at) => {
  task.segment = segmentId;
  if (at) task.touchedAt = at;
};

// 这一段过了：段里做完的条目跟着算数。
export const acceptIn = (task, segmentId) => {
  if (task.segment === segmentId && task.status === "done") task.status = "accepted";
};

// 判不合格：这一段里算过数的条目退回做完待重交。
export const reopenIn = (task, segmentId) => {
  if (task.segment === segmentId && task.status === "accepted") task.status = "done";
};

// 标准被改正过几次：只在「标准引用的命令已不在命令面」时才收改正，记次数是为了看得出一个人在纠同一句。
export const bumpCriteria = (task) => {
  task.changedCriteria = (task.changedCriteria ?? 0) + 1;
};

export const setSource = (task, source) => {
  if (source !== undefined) task.source = source;
};

export const setTitle = (task, title, at) => {
  task.title = title;
  task.touchedAt = at;
};

export const setCriteria = (task, criteria, at) => {
  task.criteria = criteria;
  task.touchedAt = at;
};

export const setOrder = (task, order, at) => {
  task.order = order;
  task.touchedAt = at;
};

