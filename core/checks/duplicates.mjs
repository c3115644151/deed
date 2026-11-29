// core/checks/duplicates.mjs：一条检查。
// 同一条逻辑没有第二处：跨文件的同形函数体。
//
// 一条检查只读事实（重放出来的 doc + 盘上的目录快照），只交回 pass/fail/na 与一句诊断。

export const check = {
    id: "duplicates",
    title: "同一条逻辑没有第二处",
    capability: "一个答案只有一个定义",
    fix: "两份同形的函数合成一处，放它现在该住的地方（facts/ 或 policy/），调用方改 import",
    // 拆文件只管"分开"，不管"不许分叉"。这条专门抓分叉：两个文件里出现同一个形状的函数体
    // （改过名字也算），说明同一段逻辑被抄了第二遍。
    judge: ({ tree }) => {
      if (!tree) return { verdict: "na", detail: "这次没带目录快照" };
      if (!tree.self) return { verdict: "na", detail: "这个工作区不是 deed 自己" };
      const groups = tree.duplicates ?? [];
      if (groups.length === 0) return { verdict: "pass", detail: "没有跨文件的同形函数体" };
      return {
        verdict: "fail",
        detail: groups.length + " 处同形：" + groups.slice(0, 3).map((group) => group.join(" == ")).join("；"),
        fix: "两份同形的函数合成一处，放它现在该住的地方（facts/ 或 policy/），调用方改 import",
      };
    },
  };
