// policy/verbs：每一步允许敲哪些动词——一张机读的分派表（第 60 版）。
//
// agent 拿到的回执里写着「下一步是什么」，但它还要知道「这一步我能用哪些命令」。
// 从前这件事散在三处：state 的下一步那句话、帮助的分组、技能里的表；三处各自维护，
// 加一个动词就要记得改第三处。这里只有一份：kind → 动词。

// 每一步都可能用到的（看、问、改设置）：它们是横着的那一层，不算进上面任何一个 kind。
export const ANYTIME = ["state", "session", "check", "diff"];

export const BY_KIND = {
  // 讨论：把这一期要做成什么说清
  begin: ["open", "goal"],
  "need-goal": ["goal"],
  // 执行：领号、做事、交
  "open-segment": ["task", "plan", "submit"],
  deliver: ["task", "claim", "deliver", "submit"],
  claimed: ["deliver", "release"],
  "pin-files": ["task", "submit"],
  // 验收：出清单、写结论、签收（签收是人）
  "verdict-missing-fresh": ["review"],
  "sign-clear": ["review", "sign"],
  "sign-blocked": ["task", "submit", "review"],
  // 退回重做：点名的条目先交一版
  "fail-fresh": ["task", "submit", "review"],
  "fail-stuck": ["task", "review"],
  "fail-stuck-deferred": ["task"],
  "fail-dropped": ["task", "review"],
  "fail-restart": ["task", "review"],
  "fail-new-period": ["open", "review"],
  // 期结束了：决定下一期做什么
  "period-closed": ["open", "goal", "session"],
  // 有整体计划时，下一步在计划段上
  "phase-open": ["open"],
  "phase-plan": ["phase", "open"],
};

// 分派表只收账本里能写的动词：help 不在 SPEC 里，这里也就不必再滤它一遍。
export const verbsFor = (kind) => {
  const own = BY_KIND[String(kind)] ?? [];
  return [...new Set([...own, ...ANYTIME])];
};