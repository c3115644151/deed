// core/checks/workspace.mjs：一条检查。
// 表里唯一一条在重放之前就成立的检查：别的都要先有 doc，而 doc 是重放出来的。
//
// 一条检查只读事实（重放出来的 doc + 盘上的目录快照），只交回 pass/fail/na 与一句诊断。

export const check = {
    id: "workspace",
    title: "账本可读、审查设置已声明",
    capability: "三种状态与账本",
    fix: "deed check --ledger 看坏在哪一行；deed init 补审查设置",
    // 表里唯一一条在重放之前就成立的检查：别的检查都要先有 doc，而 doc 是重放出来的。
    // 账本读不动的时候，下面每条都没有输入——这一条先说清楚，别让状态报出一个通过率。
    judge: ({ doc, ledger }) => {
      if (ledger && ledger.ok === false)
        return {
          verdict: "fail",
          detail: "账本读不动：" + (ledger.why ?? "某一行的形状不成立") + "（deed check --ledger 看那一行与修法）",
        };
      if (!doc || !Array.isArray(doc.sessions))
        return { verdict: "fail", detail: "账本读不出会话：这个目录还没接过 deed" };
      if (doc.config === null || doc.config === undefined)
        return { verdict: "fail", detail: "账本里没有审查设置：init 还没跑过" };
      return { verdict: "pass", detail: doc.sessions.length + " 期" };
    },
  };
