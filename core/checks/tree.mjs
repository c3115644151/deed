// core/checks/tree.mjs：一条检查。
// 每个源文件都在这份地图上，地图上每一行也真有文件（.deed/map.md，deed map --write 生成；
// 没有它时读 docs/STRUCTURE.md）。
//
// 默认不跑：地图过期不挡任何事——重打一份就完了，它不是「不满足就不许过」的那类规矩。
//
// 一条检查只读事实（重放出来的 doc + 盘上的目录快照），只交回 pass/fail/na 与一句诊断。

export const check = {
    id: "tree",
    title: "每个文件都在这份地图上，地图上每一行也真有文件",
    capability: "结构约束（R4 的前置：找得到才改得对）",
    fix: "deed map --write 重打一份地图（它由各文件的首句注释生成）；新文件记得写首句",
    judge: ({ tree }) => {
      if (!tree) return { verdict: "na", detail: "这次没带目录快照" };
      // 地图对任何项目都成立：标准全在盘上（源文件有哪些、地图列了哪些），不靠项目先声明什么。
      // 没有地图时是先缺一件工具，不是做错了事——所以是 na，并指到生成它的那一条命令。
      const listed = tree.map ?? null;
      if (listed === null) return { verdict: "na", detail: "还没有地图：deed map --write 生成一份（它由各文件的首句注释生成）" };
      const onDisk = new Set((tree.files ?? []).filter((f) => /\.(?:mjs|cjs|js|jsx|ts|tsx|java|kt|py|go|rs|lua)$/u.test(f)));
      const missing = [...onDisk].filter((f) => !listed.includes(f));
      const stale = listed.filter((f) => !onDisk.has(f));
      if (missing.length > 0) return { verdict: "fail", detail: missing.length + " 个文件不在地图上：" + missing.slice(0, 4).join("、") };
      if (stale.length > 0) return { verdict: "fail", detail: "地图上有 " + stale.length + " 行已经没有文件了：" + stale.slice(0, 4).join("、") };
      return { verdict: "pass", detail: onDisk.size + " 个文件，地图一一对上" };
    },
  };
