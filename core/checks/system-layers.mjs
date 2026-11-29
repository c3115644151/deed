// core/checks/system-layers.mjs：一条检查。
// deed 自己这套源码的依赖方向：声明的层方向说了算，内置表只兜底。
//
// 一条检查只读事实（重放出来的 doc + 盘上的目录快照），只交回 pass/fail/na 与一句诊断。
import { layerOf, MAY_IMPORT } from "./shared.mjs";

export const check = {
    id: "system-layers",
    title: "deed 自己的依赖方向",
    capability: "结构约束（R3）",
    fix: "把查询下沉 core/facts，把 io 推回 cli；需要的值当参数传进来",
    judge: ({ project, tree }) => {
      if (!tree) return { verdict: "na", detail: "这次没带目录快照" };
      // 这三条量的是 deed 这套源码；用户项目有自己的分层声明（由 shape 那条判）。
      if (!tree.self) return { verdict: "na", detail: "这个工作区不是 deed 自己" };
      // 方向以声明为准：项目自己说了谁能引谁（project.declare 的 layers.mayImport），
      // 这张表只在那一层没声明时兜底。两处都写着，就等于同一件事有两个口径——
      // 声明改了这条检查不跟着变，那它量的就不是这个项目的结构。
      const declared = new Map((project?.layers ?? []).map((one) => [one.dir.replace(/\/+$/u, ""), one]));
      const allowed = (from, to) => {
        const one = declared.get(from);
        if (!one) return (MAY_IMPORT[from] ?? []).includes(to);
        const targets = one.mayImport ?? [];
        const role = (project?.layers ?? []).find((x) => x.dir.replace(/\/+$/u, "") === to)?.role ?? to;
        return targets.includes(to) || targets.includes(role);
      };
      const broken = [];
      for (const edge of tree.imports) {
        // 测试是"用这套结构的人"，它可以引任何一层；结构约束只管产品代码。
        if (edge.from.startsWith("test/")) continue;
        const from = layerOf(edge.from);
        const to = layerOf(edge.to);
        if (!from || !to || from === to) continue;
        // 只判 deed 自己那五层：别的名字（app/tests/docs…）不归这条管。
        if (!MAY_IMPORT[from] || !MAY_IMPORT[to]) continue;
        if (!allowed(from, to)) broken.push(edge.from + " → " + to + "（" + edge.to + "）");
      }
      if (broken.length > 0)
        return { verdict: "fail", detail: broken.length + " 处反向依赖：" + [...new Set(broken)].slice(0, 3).join("；") };
      return { verdict: "pass", detail: tree.imports.length + " 条相对引用，方向都对" };
    },
  };
