// core/replay/owners.mjs：哪些字段只许哪几个模块写。
//
// 为什么要有它：概念不是从名字（task/segment…）读出来的，是从「谁写这片状态」推出来的。
// 一个字段散在五六处赋值时，没有任何文件能回答「它现在是什么」——拆分挡不住这件事，只有声明加检查能挡。
//
// 为什么按字段名而不是「实体.字段」：代码里的变量名不可靠（home/one/segment 可能是同一片状态），
// 而字段名是死的。代价是同名字段跨实体时会一起登记——所以登记的是「这片字段名的写者集合」，写清了就不是意外。
export const OWNERS = {
  // 条目
  // status 也是「整体计划里那一段走到哪了」：facts/roadmap.mjs 由会话与期算出它，
  // 与条目的 status 同名不同物——表按字段名登记，所以这一行写的是「这片名字的两个写者」。
  status: ["facts/task-state.mjs", "facts/roadmap.mjs"],
  evidence: ["facts/task-state.mjs"],
  deferredWhy: ["facts/task-state.mjs"],
  touchedAt: ["facts/task-state.mjs", "facts/segment-state.mjs"],
  revived: ["facts/task-state.mjs"],
  undone: ["facts/task-state.mjs"],
  changedCriteria: ["facts/task-state.mjs"],
  // 段
  plannedAt: ["facts/segment-state.mjs"],
  sealedBy: ["facts/segment-state.mjs"],
  sealedWhy: ["facts/segment-state.mjs"],
  sealedByReview: ["facts/segment-state.mjs"],
  // reviewedAt/reviewedBy 曾是第二套「审查过了」的字段：已并进 reviewAt/reviewBy/reviewVerdict，
  // 留着这两行等于给旧账本之外的新代码开一条写入口。
  reviewAt: ["facts/segment-state.mjs"],
  reviewBy: ["facts/segment-state.mjs"],
  reviewVerdict: ["facts/segment-state.mjs"],
  verdict: ["facts/segment-state.mjs"],
  judgedAt: ["facts/segment-state.mjs"],
  judgedBy: ["facts/segment-state.mjs"],
  // closedAt 有三个写者，各写自己那一种东西：段的关闭由「这一段还有没有活挂着」算出来
  // （facts/segment.mjs 的 settleSegments，每读一行重算一次）；旧行里的封存/判决那两条路
  // 也写它（facts/segment-state.mjs，含义第 50 版及以前的行按当时的样子读）；
  // 会话与题的关闭时刻同名，由它们自己的 state 模块写。
  closedAt: ["facts/segment-state.mjs", "facts/segment.mjs", "facts/session-state.mjs", "facts/ask-state.mjs"],
  // 会话
  // 一期有一句目标，整体计划也有一句（`roadmap.goal`）：后者由它自己的 reducer 写。
  goal: ["facts/session-state.mjs", "replay/reducers/roadmap.mjs"],
  // 主人：开一期的那一轮记下的客户端会话号，以后不再变。
  own: ["facts/session.mjs"],
  // 名字的写者只有一个：`deed session --name "…"`（面板改名按钮也落在同一个事实）。
  name: ["facts/session-state.mjs"],
  names: ["facts/session-state.mjs"],
  closeKind: ["facts/session-state.mjs"],
  sign: ["facts/session-state.mjs"],
  words: ["facts/session-state.mjs"],
  title: ["facts/session-state.mjs", "facts/task-state.mjs"],
  points: ["facts/session-state.mjs", "facts/topic-state.mjs"],
  // 讨论的四格：只有这一个写者（reducers/decide.mjs 经 facts/decide-state.mjs 写）。
  main: ["facts/decide-state.mjs"],
  decided: ["facts/decide-state.mjs"],
  opens: ["facts/decide-state.mjs"],
  rejects: ["facts/decide-state.mjs"],
  topics: ["facts/session-state.mjs"],
  segments: ["facts/session-state.mjs"],
  // 审查与议题
  // 交出那一份清单被谁回答：结论写入账本时写，只有这一处。
  answeredBy: ["replay/verdict/apply.mjs"],
  // 清单被撤回：与「被回答」是同族的两条出路，写者也只有一处。
  withdrawnAt: ["replay/reducers/brief.mjs"],
  withdrawnBy: ["replay/reducers/brief.mjs"],
  withdrawnWhy: ["replay/reducers/brief.mjs"],
  // 段是不是从别处改过来的那一段：建段时定下，改到下一段时再起一次。
  carried: ["facts/segment.mjs", "replay/reducers/work-carry.mjs"],
  voidedAt: ["facts/review-state.mjs"],
  voidedBy: ["facts/review-state.mjs"],
  voidedWhy: ["facts/review-state.mjs"],
  supersededBy: ["facts/review-state.mjs"],
  overturned: ["facts/review-state.mjs"],
  body: ["facts/topic-state.mjs"],
  state: ["facts/topic-state.mjs", "facts/ask-state.mjs"],
  hold: ["replay/reducers/topic-create.mjs"],
  establishedAt: ["facts/topic-state.mjs"],
  establishedBy: ["facts/topic-state.mjs"],
  releasedAt: ["facts/topic-state.mjs"],
  releasedBy: ["facts/topic-state.mjs"],
  absorbedBy: ["facts/topic-state.mjs"],
  exported: ["facts/topic-state.mjs"],
  exportedAt: ["facts/topic-state.mjs"],
  // 问题（ask）
  decision: ["facts/ask-state.mjs"],
  why2: ["facts/ask-state.mjs"],
};
