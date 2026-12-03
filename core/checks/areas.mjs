// core/checks/areas.mjs：一条检查。
// 一句话：声明了项目区，被跟踪的文件就都该有归属——区外那几只说明范围缩小得不对。
//
// 这条不判断「那个目录该属于哪一类」，只把漏在外面的路径列出来：范围缩得对不对，
// 靠一张可核的清单看着（§17.2）。没声明过区就是全区，这条不适用。

const inside = (one, areas) => areas.some((area) => one === area.dir || one.startsWith(area.dir + "/"));

export const check = {
  id: "areas",
  title: "项目区之外没有漏掉的文件",
  capability: "「diff 只算区内的路径」这句话可复核",
  fix: '把漏掉的目录补进声明（deed project --area "src:source"），或者说明它为什么不属于这个项目',
  judge: ({ project, tree }) => {
    const areas = project?.areas ?? [];
    if (areas.length === 0) return { verdict: "na", detail: "没有声明项目区：diff 算全区" };
    if (!tree || !Array.isArray(tree.files)) return { verdict: "na", detail: "这次没带目录快照" };
    // 只问「住在一个目录里却没有归属」的文件：根目录那几只（README、LICENSE、AGENTS.md）
    // 不占任何目录，本来就不该被某个区收；账本与点开头的目录是 deed 自己的东西。
    // 绝对路径那条是采集来的别处的东西，不属于这个工作区，也不该在这儿被点名。
    const loose = tree.files.filter(
      (one) =>
        !inside(one, areas) &&
        one.includes("/") &&
        !one.startsWith(".") &&
        !one.includes(":") &&
        !one.startsWith("/") &&
        !one.startsWith("%"),
    );
    if (loose.length === 0) return { verdict: "pass", detail: areas.length + " 个区之外没有漏掉的文件" };
    const shown = loose.slice(0, 8);
    return {
      verdict: "fail",
      detail: loose.length + " 个文件不属于任何项目区：" + shown.join("、") + (loose.length > shown.length ? "…" : ""),
      fix: '把它们补进声明（deed project --area "目录:类型"），或者挪进已有的区',
    };
  },
};
