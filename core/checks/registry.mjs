// core/checks/registry.mjs：一条检查。
// 每一种事件都有它的处理处：账本里的类型与重放里的处理处一一对上。
//
// 一条检查只读事实（重放出来的 doc + 盘上的目录快照），只交回 pass/fail/na 与一句诊断。

export const check = {
    id: "registry",
    title: "每一种事件都有它的处理处",
    capability: "结构约束（R2）",
    fix: "在 core/events/<域>.mjs 里登记这一种，在 core/replay/reducers/<域>.mjs 里写它的处理",
    judge: ({ tree }) => {
      if (!tree) return { verdict: "na", detail: "这次没带目录快照" };
      if (!tree.self) return { verdict: "na", detail: "这个工作区不是 deed 自己" };
      const handlers = new Set();
      // 过渡期：旧的 fold switch 也算"有处理处"；移完之后这条检查自然会要求注册表。
      for (const hit of tree.foldCases ?? []) handlers.add(hit);
      for (const hit of tree.reducerKinds ?? []) handlers.add(hit);
      if (handlers.size === 0) return { verdict: "na", detail: "没有找到任何事件处理处" };
      const missing = (tree.eventKinds ?? []).filter((kind) => !handlers.has(kind));
      const extra = [...handlers].filter((kind) => !(tree.eventKinds ?? []).includes(kind) && kind !== "default");
      if (missing.length > 0) return { verdict: "fail", detail: missing.length + " 种事件没有处理处：" + missing.slice(0, 4).join("、") };
      if (extra.length > 0) return { verdict: "fail", detail: "这些处理处没有对应的事件定义：" + extra.slice(0, 4).join("、") };
      return { verdict: "pass", detail: (tree.eventKinds ?? []).length + " 种事件，都有处理处" };
    },
  };
