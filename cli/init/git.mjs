// cli/init/git.mjs：这个工作区有没有自己的仓库。
//
// 执行层靠检查点量范围，没有仓库就没有范围。这里只回答一件事：
// 这个目录是不是**自己**的仓库——不是「能不能在某个仓库里」，是「上溯到的那个仓库是不是它」。
// 被外层仓库罩着的情况必须报出来：那样拍出来的快照会连外层的文件一起收进去，
// 而 agent 还以为自己在量自己的工作区。
import { launchSync } from "../../lib/proc.mjs";

const git = (root, args) => launchSync("git", args, { cwd: root, encoding: "utf8", timeout: 60000 });

export const topOf = (root) => {
  const one = git(root, ["rev-parse", "--show-toplevel"]);
  return one.status === 0 ? one.stdout.trim() : null;
};

export const hasOwnGit = (root) => {
  const top = topOf(root);
  return top !== null && top.replace(/\\/gu, "/").toLowerCase() === root.replace(/\\/gu, "/").replace(/\/+$/u, "").toLowerCase();
};

// 返回 { ok, note }：ok 为 false 时 init 要停住——那不是「降级使用」，
// 是这个目录还没达到能记账的要求（拍不出检查点，落下的每一条范围都是假的）。
// 环境三样：node（跑 deed 的这个）、git（量范围的这个）、身份（拍检查点时签名的那个人）。
// init 把它们报一行，之后不再问。
const envOf = (root, version) => {
  const ident = git(root, ["var", "GIT_COMMITTER_IDENT"]);
  const who = ident.status === 0 ? ident.stdout.trim().replace(/\s+\d+\s+[+-]\d{4}$/u, "") : "（没有）";
  return { node: process.versions.node, git: (version || "").trim().replace(/^git version\s+/u, ""), ident: who };
};

export const ensureGit = (root) => {
  // git 是硬前提，不是「有更好」：检查点就是一个 commit 对象（lib/checkpoint.mjs），
  // 没有 git 就没有范围。这一步只**问**，没有 git 就停在这里说清，不做别的。
  const probe = git(root, ["--version"]);
  const version = probe.status === 0 ? probe.stdout.trim() : "";
  if (probe.error?.code === "ENOENT" || probe.status === null)
    return {
      ok: false,
      note:
        "这台机器上没有 git：deed 量一次交付动了什么，靠的是 git 的对象（检查点就是一个 commit 对象），" +
        "没有 git 就量不出来。先装上 git 再来",
    };
  const top = topOf(root);
  if (top && !hasOwnGit(root))
    return {
      ok: false,
      note:
        "这个目录被外层仓库 " + top + " 罩着：检查点会把外层的文件一起收进去，量出来的范围是别人的。" +
        "把它挪到仓库外，或者在这里 git init 一个自己的，再来 deed init",
    };
  let note = null;
  if (!hasOwnGit(root)) {
    const one = git(root, ["init", "-q"]);
    if (one.status !== 0) return { ok: false, note: "git init 没成功：" + (one.stderr || "").trim() + "；先有一个自己的仓库再来" };
    note = "建了一个 git 仓库（检查点要它）";
  }
  // 身份是 git 自己的事：检查点要作者与提交者，但配不配、配成什么，归 git，不归 deed。
  // 这里只问一句「能不能落成对象」，不能就停下并指回 git——deed 不替你写 git 的配置。
  const ident = git(root, ["var", "GIT_COMMITTER_IDENT"]);
  if (ident.status !== 0)
    return {
      ok: false,
      note:
        "git 还没有身份（user.name / user.email）：检查点要它，而这一步归 git，不归 deed。" +
        "配好再来（比如 git config --global user.name/user.email）。git 说的是：" +
        ((ident.stderr || "").trim().split(/\r?\n/u)[0] || "（没有输出）"),
    };
  return { ok: true, note, env: envOf(root, version) };
};

// 账本随工作区提交。不提交，换机器或清理工作树就丢了历史——而 deed 不写 .gitignore，
// 所以这里只回答三件事：已经跟踪（不必吭声）、还没跟踪（给一条命令）、被谁挡住（说出那一行）。
export const ledgerStanding = (root) => {
  const ignored = git(root, ["check-ignore", "-v", "--", ".deed"]);
  if (ignored.status === 0)
    return { state: "ignored", by: (ignored.stdout || "").trim().split("\t")[0] || ".gitignore" };
  const tracked = git(root, ["ls-files", "--", ".deed"]);
  return { state: tracked.status === 0 && tracked.stdout.trim() !== "" ? "tracked" : "untracked" };
};

// 已经记过账的工作区，每一条命令都先问一次仓库还在不在：检查点拍不出来，
// 谁都以为范围是量出来的，其实它有个假的样子。
export const repoGuard = (root, hasLedger) => {
  if (!hasLedger) return null;
  if (hasOwnGit(root)) return null;
  const top = topOf(root);
  return top
    ? "这个工作区的账本在，但它被外层仓库 " + top + " 罩着：拍出来的范围会算进别人的文件。先有一个自己的 git 仓库再来"
    : "这个工作区的账本在，但它还不是 git 仓库：先有一个 git 仓库（deed init 会替你建），没有检查点就没有改动范围";
};
