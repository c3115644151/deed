// core/checks/shape.mjs：一条检查。
// 这个工作区的项目像不像个项目：范式里的格齐不齐、目录有没有归属。
//
// 一条检查只读事实（重放出来的 doc + 盘上的目录快照），只交回 pass/fail/na 与一句诊断。
import { PARADIGM } from "./shared.mjs";

export const check = {
    id: "shape",
    title: "文件树符合范式",
    capability: "结构约束",
    fix: '缺的格补上目录并用 deed project 声明它是哪一格（role）；盘上多出来的顶层目录认领成一格或写进 extras',
    judge: ({ project, tree, doc }) => {
      if (!project) return { verdict: "na", detail: "没有声明成项目" };
      if (project.shape === "free" || project.shape === "none")
        return { verdict: "na", detail: "这个项目声明不用结构：范式在这里不适用" };
      const layers = project.layers ?? [];
      if (layers.length === 0)
        return { verdict: "fail", detail: "声明成项目了，但没写分层：没有分层就没有可核的结构" };
      if (!tree) return { verdict: "na", detail: "这次没带目录快照" };

      // ① 范式要求的格必须在：缺一格，结构里就少了一类系统要读的东西。
      const roles = new Map(layers.map((one) => [one.role, one]));
      const absent = (PARADIGM[project.shape] ?? []).filter((role) => !roles.has(role));
      if (absent.length > 0)
        return { verdict: "fail", detail: "这一类项目缺这" + absent.length + "格：" + absent.join("、") };

      // ② 格在不在，按 role 判（①已经判过），不按目录名判：一个仓库把可执行的哪一层叫 cli
      // 还是叫 app，是它的历史，不是它缺了一类东西。这里只把偏离印出来，让读的人看得见——
      // 允许改名不等于允许消掉一格：① 仍然要求每一格都在，④ 仍然要求每个目录都有归属。
      const renamed = layers.filter((one) => one.role !== one.dir && (PARADIGM[project.shape] ?? []).includes(one.role));

      // 还没开工的一期：清单是第一条条目落下来时才有的事，拿它当入场券等于把因果倒过来
      // （初始化那一步本来就卡在这）。没开工时，下面两处只把不对的地方印出来，不判红。
      const working = (doc?.sessions ?? []).some((one) => (one.tasks ?? []).length > 0);

      // ③ 声明的目录得在盘上（空目录不算：结构的意义是里面真放了东西）。
      const missing = layers.filter((one) => !tree.files.some((file) => file === one.dir || file.startsWith(one.dir + "/")));
      if (missing.length > 0 && !working)
        return {
          verdict: "pass",
          detail:
            "格都声明了，盘上还没有：" + missing.map((one) => one.dir).join("、") +
            "——第一份清单落下来之后这一项才开判（deed submit 写第一条）",
        };
      if (missing.length > 0)
        return { verdict: "fail", detail: "这些目录在盘上找不到：" + missing.map((one) => one.dir).join("、") };

      // ④ 盘上每个顶层目录都要有归属：认领成一格，或写进 extras 说清它不参与结构。
      const extras = new Set(project.extras ?? []);
      const tops = [...new Set(tree.files.map((file) => file.split("/")[0]))].filter((one) =>
        tree.files.some((file) => file.startsWith(one + "/")),
      );
      const roleNames = new Set(PARADIGM[project.shape] ?? []);
      const hiding = [...extras].filter((one) => roleNames.has(one));
      if (hiding.length > 0)
        return { verdict: "fail", detail: "这些目录本来就是范式里的格，不能当成 extras 藏起来：" + hiding.join("、") };
      const homeless = tops.filter((one) => !extras.has(one) && !layers.some((layer) => one === layer.dir || one.startsWith(layer.dir + "/")));
      if (homeless.length > 0)
        return { verdict: "fail", detail: "这些顶层目录没有归属：" + homeless.slice(0, 5).join("、") + "（认领成一格，或写进 extras）" };

      // ⑤ 跨格的依赖方向。
      const where = (file) => layers.find((one) => file === one.dir || file.startsWith(one.dir + "/")) ?? null;
      const broken = [];
      for (const edge of tree.imports) {
        const from = where(edge.from);
        const to = where(edge.to);
        if (!from || !to || from === to) continue;
        if (!from.mayImport.includes(to.role) && !from.mayImport.includes(to.dir))
          broken.push(from.dir + " → " + to.dir + "（" + edge.from + "）");
      }
      if (broken.length > 0)
        return { verdict: "fail", detail: "依赖方向反了：" + [...new Set(broken)].slice(0, 3).join("；") };

      // ⑥ 格里的东西要真成立：目前只有两份能被机械判——
      // 清单（系统每次 submit 都读它）与测试（tests 格里得有测试文件，不能只是个空壳）。
      if (!tree.plan) {
        if (working) return { verdict: "fail", detail: "清单不成立：有条目却没有可读的 sessions/<档案>/execute/tasks.md（deed submit 出草稿）" };
        return {
          verdict: "pass",
          detail:
            layers.length + " 个目录，格都在、都有归属、方向都对" +
            (renamed.length > 0 ? "（偏离：" + renamed.map((one) => one.role + " 用 " + one.dir).join("、") + "）" : "") +
            "；清单还没写：第一条条目落下来之后再看这一项",
        };
      }
      const testsLayer = layers.find((one) => one.role === "tests");
      const hasTest = testsLayer && tree.files.some((file) => file.startsWith(testsLayer.dir + "/") && /\.(?:test|spec)\./u.test(file));
      if (!hasTest) return { verdict: "fail", detail: "tests 格里没有一个测试文件：这一格是空的" };

      return {
        verdict: "pass",
        detail:
          layers.length + " 个目录，格都在、都有归属、方向都对" +
          (renamed.length > 0 ? "（偏离：" + renamed.map((one) => one.role + " 用 " + one.dir).join("、") + "）" : ""),
      };
    },
  };
