// core/checks/trash.mjs：一条检查。
// 临时件只有一个根：顶层目录要么有被 git 跟踪的文件，要么是本套的系统目录。
//
// 一条检查只读事实（重放出来的 doc + 盘上的目录快照），只交回 pass/fail/na 与一句诊断。

export const check = {
    id: "trash",
    title: "临时件只有一个根",
    capability: "删掉的成本可预期",
    fix: "临时件写进 .tmp/<种类>/（lib/tmp.mjs 的 tmpDir）；不要在仓库里另建临时目录",
    // 临时件散在仓库各处时，"删掉不影响项目"这句话就不成立了：
    // 谁也不知道哪一份 .shots/.deed-test/.archify 是别人还要用的。
    only: "self",
    judge: ({ project, tree }) => {
      if (!tree) return { verdict: "na", detail: "这次没带目录快照" };
      // 这条量的是 deed 自己的仓库：用户项目的临时件不归这条管。
      if (!tree.self) return { verdict: "na", detail: "这个工作区不是 deed 自己" };
      // 规矩不是名单：顶层目录要么有被 git 跟踪的文件（它就是项目的一部分），
      // 要么是这套东西自己的两个系统目录（.git 与 .deed/.tmp）。别的都是临时根——
      // 名字叫什么不重要，%SystemDrive%、.shots、.deed-test 都是同一类事。
      // 走盘时按忽略清单剪掉了整棵目录（临时树、依赖缓存）：那些目录里的文件不进来，
      // 但它们仍是顶层目录，靠 tree.topDirs 数到——剪枝不该让任何一条检查改判。
      const tops = [...new Set([...(tree.topDirs ?? []), ...(tree.files ?? []).map((one) => one.split("/")[0])])];

      // extras 是「这些顶层目录我认下了、不参与结构」（deed project --extras）。
      // 同一个问题不该两处各判一遍：shape 检查用它判归属，这里就该用它判临时根。
      const system = new Set([".git", ".deed", ".tmp", "node_modules", ...((project?.extras ?? []).map(String))]);
      if (Array.isArray(tree.trackedTops)) {
        const kept = new Set(tree.trackedTops);
        // 被忽略清单整棵挡在外面的顶层目录，等于「没有文件被跟踪」的那种临时根：照样点名。
        const found = tops.filter((one) => !kept.has(one) && !system.has(one));
        if (found.length === 0) return { verdict: "pass", detail: "临时件都在 .tmp/ 下（" + tops.length + " 个顶层目录都有主人）" };
        return {
          verdict: "fail",
          detail: "这些顶层目录里没有一个文件被 git 跟踪，像是随手建的临时根：" + found.join("、"),
          fix: "临时件写进 .tmp/<种类>/（lib/tmp.mjs 的 tmpDir）；要留下的东西就提交进去",
        };
      }
      // 没有 git 可问：退回名字表，只认那几个真出现过的东西。
      const roots = ["undefined", "%SystemDrive%", "support"];
      const found = roots.filter((one) => tops.includes(one));
      if (found.length === 0) return { verdict: "pass", detail: "临时件都在 .tmp/ 下" };
      return {
        verdict: "fail",
        detail: "仓库里另有临时目录：" + found.join("、"),
        fix: "临时件写进 .tmp/<种类>/（lib/tmp.mjs 的 tmpDir）；不要在仓库里另建临时目录",
      };
    },
  };
