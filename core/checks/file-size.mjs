// core/checks/file-size.mjs：一条检查。
// 一个文件在管几件事：分支数硬、行数软。纯字面量只受行数约束。
//
// 一条检查只读事实（重放出来的 doc + 盘上的目录快照），只交回 pass/fail/na 与一句诊断。
import { DATA, WHY_LONG, CLASS_LIMITS, classOf, LIMITS } from "./shared.mjs";

export const check = {
    id: "file-size",
    title: "单文件的分支数在上限内",
    capability: "结构约束（R1）",
    fix: "说清它其实在答的第二个问题并据此拆文件；数据与逻辑分家；都不成立就写 why-long 登记豁免",
    judge: ({ tree, project }) => {
      if (!tree || !tree.stats) return { verdict: "na", detail: "这次没带目录快照" };
      // 声明了 class 就按类判（任何项目都成立）；没声明才退回「这个工作区是 deed 自己」的路径默认。
      const byClass = (project?.layers ?? []).some((layer) => layer.class);
      if (!byClass && !tree.self) return { verdict: "na", detail: "这个工作区不是 deed 自己，也没声明结构类" };
      const declared = byClass ? Object.assign({}, tree, { project }) : tree;
      const over = [];
      const long = [];
      for (const one of tree.stats) {
        if (DATA.some((re) => re.test(one.file))) {
          if (one.lines > 800) long.push("data · " + one.file + " 行 " + one.lines + ">800");
          continue;
        }
        // 类只对脊柱与实体收紧：通道的大小来自它要翻译多少种动作（一张表），不来自决策分支；
        // 支撑同理。所以这两个类退回按路径的默认上限，免得把表当成逻辑拆。
        const klass = byClass ? classOf(declared, one.file) : null;
        const byKlass = klass && (klass === "spine" || klass === "entity") ? { what: klass, ...CLASS_LIMITS[klass] } : null;
        const rule = byKlass ?? LIMITS.find((limit) => limit.match.test(one.file));
        if (!rule) continue;
        if (one.branches > rule.branches) over.push(rule.what + " · " + one.file + " 分支 " + one.branches + ">" + rule.branches);
        else if (one.lines > rule.lines) long.push(rule.what + " · " + one.file + " 行 " + one.lines + ">" + rule.lines);
      }
      const waived = over.filter((one) => Object.keys(WHY_LONG).some((f) => one.includes(f)));
      const real = over.filter((one) => !waived.includes(one));
      if (real.length > 0)
        return {
          verdict: "fail",
          detail:
            real.length + " 个文件分支超限：" + real.slice(0, 4).join("；") +
            (waived.length ? "（登记豁免 " + waived.length + " 条：" + waived.join("；") + "）" : "") +
            (long.length ? "（另有 " + long.length + " 个文件行数超限，只列不判）" : ""),
        };
      return {
        verdict: "pass",
        detail: tree.stats.length + " 个源文件，分支都在上限内" + (long.length ? "；行数超限 " + long.length + " 个（软）" : ""),
      };
    },
  };
