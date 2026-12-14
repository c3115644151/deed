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
  // 问题的作者与结论：写进账本的那一格由 ask 自己的 state 模块写。
  by: ["facts/ask-state.mjs"],
  resolvedAt: ["facts/decide-state.mjs"],
  resolvedBy: ["facts/decide-state.mjs"],
  overturnedAt: ["facts/decide-state.mjs"],
  overturnedWhy: ["facts/decide-state.mjs"],
  // 条目上后加的几格（第 60 版起由命令写、由 reducer 落）：
  // changed 是交付记下的路径（facts/task.mjs 从历次交付推出来），其它几格各在 task-state。
  changed: ["facts/task.mjs"],
  criteria: ["facts/task-state.mjs"],
  order: ["facts/task-state.mjs"],
  segment: ["facts/task-state.mjs"],
  topic: ["facts/topic-state.mjs"],
  // source 有两个写者，各不相同的东西：条目上那一格是它的来处（task-state），
  // 另一处是标准对账时的临时上下文（cli/submit/standards.mjs 把清单那一格抄进 context 再比）。
  source: ["facts/task-state.mjs", "cli/submit/standards.mjs"],
  // 领取与交付：一条活被谁领走、谁交的。领、交、撤三条路各写自己那一段。
  claim: ["replay/reducers/claim.mjs", "replay/reducers/delivery.mjs", "replay/reducers/undo.mjs"],
  owner: ["replay/reducers/delivery.mjs", "replay/reducers/undo.mjs"],
  background: ["replay/reducers/work.mjs"],
  // 每一行事件的 session 章：只由 facts/session-of.mjs 盖（路由靠它，第二处盖章就是第二套真相）。
  s: ["facts/session-of.mjs"],
  // 段的编号在建段那一刻发，之后不再改。
  id: ["facts/segment-state.mjs"],
  // 全局那三格：设置、焦点、项目声明、机制开关、整体计划。
  config: ["replay/reducers/session/config.mjs"],
  focus: ["replay/reducers/session/open.mjs"],
  project: ["replay/reducers/session/project.mjs"],
  mechanisms: ["replay/reducers/mechanism.mjs"],
  roadmap: ["replay/reducers/roadmap.mjs"],
};
// 不是账本状态的字段：它们要么是一次计算里的局部名，要么是通道与界面自己的东西。
// 表里写的是「为什么它不是状态」——留空等于留一条后路，下一个人就会把真状态藏进来。
// 体检对它的用法：账本层（core/）写了一个两头都不在的名字，红；通道与界面写的，只列。
export const NOT_STATE = {
  // 一次计算里的局部名（函数内部的 let / 中间结果），谁也不读它第二次。
  active: "facts/roadmap.mjs 里算「哪一段在推进」时的局部变量",
  ok: "审计结果的局部行（core/mechanisms/audit.mjs），不进账本",
  sectionTitle: "清单草稿解析出来的条目标题（executors/plan.mjs 的中间结果）",
  conclusion: "结论文件的解析结果（cli/review/answer/blocks），入账时改叫 verdict",
  verdictLine: "结论那一行在第几行，只在整批拒绝时印给人看",
  section: "解析器走到哪一块（头／判定／补充／为什么）",
  inComment: "解析器是不是在一段注释里",
  // 通道与界面自己的东西：HTTP、进程、终端的对象，不属于账本。
  exitCode: "子进程与守护进程的退出码（cli/session/base.mjs、hub 与 check 的探针）",
  ports: "机制运行时要的端口替身（cli/verbs/mechanism/run.mjs）",
  pathname: "board/hub.mjs 里那一次请求的路径",
  priority: "面板排行的局部权重（board/pulse/model.mjs）",
  projects: "面板正在拼的那一份项目清单（board/pulse/model.mjs）",
  armed: "适配器进程内的开关（adapters/dsh/verdicts.mjs）",
  watermark: "适配器记的读到哪一行（adapters/dsh/verdicts.mjs），不是账本事实",
  // 一次调用里的上下文对象：只在这次命令里活着。
  snap: "这次命令拍的检查点（cli/submit-body.mjs 的 ctx）",
  rangeOf: "这次命令量范围的函数（cli/submit-body.mjs 的 ctx）",
  preDirtyOf: "这次命令算「开工前就脏」的函数（cli/submit-body.mjs 的 ctx）",
  startOfNew: "这一批新条目的起点（cli/submit-body.mjs 的 ctx）",
  length: "拒绝消息的中间量（cli/submit/refusal.mjs）",
  seq: "拒绝消息的中间量（cli/submit/refusal.mjs）",
  topNumber: "拒绝消息的中间量（cli/submit/refusal.mjs）",
  bySection: "拒绝消息按节分组的中间量（cli/submit/refusal.mjs）",
  mentioned: "拒绝消息里点名过的条目集合（cli/submit/refusal.mjs）",
  // 事件行的字段：由命令面组装、reducer 只读不重写（它们不是「一片状态」，是一次记录的内容）。
  findings: "review.log 行上的补充（cli/verbs/review/log.mjs 组装）",
  gaveUp: "review.log 行上「被点名但已放弃」的那几条（cli/verbs/review/log.mjs 组装）",
  results: "review.log 行上逐条的判定（cli/verbs/review/log.mjs 组装）",
  why: "review.log 行上的理由（cli/verbs/review/log.mjs 组装）",
};
