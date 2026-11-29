// core/checks/free-names.mjs：一条检查。
// 挪过来的函数，读的名字也跟过来了：用了别处导出的名字却没 import。
//
// 一条检查只读事实（重放出来的 doc + 盘上的目录快照），只交回 pass/fail/na 与一句诊断。

export const check = {
    id: "free-names",
    title: "移过来的函数，读的名字也跟过来了",
    capability: "移函数不丢 import",
    fix: "把缺的名字补进 import（或从它现在住的那个文件取）；地图里查它住哪",
    // 移函数走的时候，它读的名字会留在原地，而 JS 只在你真跑到那一行才报 ReferenceError。
    // 这条扫的是「被当成函数调用、却既没 import 也没声明、而且在仓库别处确实被导出」的名字——
    // 正是这种漏。误报压到零的办法：先剥注释，再看调用位置，本仓现在一条不报。
    judge: ({ tree }) => {
      if (!tree) return { verdict: "na", detail: "这次没带目录快照" };
      if (!tree.self) return { verdict: "na", detail: "这个工作区不是 deed 自己" };
      if (!tree.freeNames) return { verdict: "na", detail: "这份快照没算漏名" };
      const left = Object.entries(tree.freeNames).filter(([, names]) => names.length > 0);
      if (left.length === 0) return { verdict: "pass", detail: "没有漏掉的 import" };
      return {
        verdict: "fail",
        detail: left.slice(0, 4).map(([file, names]) => file + " 用了 " + names.join("、")).join("；"),
        fix: "把缺的名字补进 import（或从它现在住的那个文件取）；地图里查它住哪",
      };
    },
  };
