// cli/init/git.mjs：这个工作区有没有自己的仓库。
//
// 执行层靠检查点量范围，没有仓库就没有范围。这里只回答一件事：
// 这个目录是不是**自己**的仓库——不是「能不能在某个仓库里」，是「上溯到的那个仓库是不是它」。
// 被外层仓库罩着的情况必须报出来：那样拍出来的快照会连外层的文件一起收进去，
// 而 agent 还以为自己在量自己的工作区。
import { spawnSync } from "node:child_process";

const git = (root, args) => spawnSync("git", args, { cwd: root, encoding: "utf8", timeout: 60000 });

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
export const ensureGit = (root) => {
  const top = topOf(root);
  if (top && !hasOwnGit(root))
    return {
      ok: false,
      note:
        "这个目录被外层仓库 " + top + " 罩着：检查点会把外层的文件一起收进去，量出来的范围是别人的。" +
        "把它挪到仓库外，或者在这里 git init 一个自己的，再来 deed init",
    };
  if (hasOwnGit(root)) return { ok: true, note: null };
  const one = git(root, ["init", "-q"]);
  if (one.status !== 0) return { ok: false, note: "git init 没成功：" + (one.stderr || "").trim() + "；先有一个自己的仓库再来" };
  // 检查点要能落成 commit 对象：没有身份就落不了。只在这个仓库里补一份，不动全局配置。
  if (git(root, ["config", "user.email"]).status !== 0) git(root, ["config", "user.email", "deed@local"]);
  if (git(root, ["config", "user.name"]).status !== 0) git(root, ["config", "user.name", "deed"]);
  return { ok: true, note: "建了一个 git 仓库（检查点要它）" };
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
