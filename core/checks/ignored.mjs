// core/checks/ignored.mjs：一条检查。
// 一句话：.gitignore 里说了不进版本库的，版本库里就该真的没有。
//
// 这条量的是「声明与事实」：两边一漂，读的人就不知道该信哪一个——
// 读 .gitignore 的以为它没被提交，翻历史的却看见它每次都在。
// 加一条 ignore、忘了 git rm --cached，是这类漂移最常见的样子。

export const check = {
  id: "ignored",
  title: ".gitignore 说了不算，版本库里要真的没有",
  capability: "「不进版本库」这句话可复核",
  fix: "对这些路径跑一次 git rm -r --cached <路径>（文件留在盘上），或者把它们从 .gitignore 里拿掉——两边只能有一个说法",
  // 只对「这个工作区自己有 .gitignore」成立：没有那一份，就没有声明可对。
  only: "self",
  judge: ({ tree }) => {
    if (!tree) return { verdict: "na", detail: "这次没带目录快照" };
    if (tree.ignoredTracked === null || tree.ignoredTracked === undefined)
      return { verdict: "na", detail: "拿不到 git：没有声明可对" };
    if (tree.ignoredTracked.length === 0)
      return { verdict: "pass", detail: "被忽略的路径一条都没留在版本库里" };
    const shown = tree.ignoredTracked.slice(0, 6);
    return {
      verdict: "fail",
      detail:
        tree.ignoredTracked.length + " 个路径写在 .gitignore 里、却还在版本库里：" + shown.join("、") +
        (tree.ignoredTracked.length > shown.length ? "…" : ""),
      fix: "对这些路径跑一次 git rm -r --cached <路径>（文件留在盘上），或者把它们从 .gitignore 里拿掉——两边只能有一个说法",
    };
  },
};
