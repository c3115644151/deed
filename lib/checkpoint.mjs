// lib/checkpoint.mjs：两个时刻之间的改动范围——用 git 的对象来量，不自己算指纹。
//
// 一次检查点 = 一个 commit 对象（父是上一个检查点），抓的是那一刻工作区的全量树。
// 用临时 index（GIT_INDEX_FILE）拍：项目真正的暂存区一个字都不动，agent 手工 git 的流程不会被搅。
// 这些对象挂在自己的 ref 上（refs/deed/ck/...），跟项目的 HEAD 与历史互不相干。
import { launchSync } from "./proc.mjs";
import fs from "node:fs";
import path from "node:path";

// core.quotepath=false：路径按 UTF-8 原样给出来。默认 git 会把非 ASCII 转成引号加八进制转义，
// 于是「.deed 开头的排掉」匹配不上（前缀变成了引号），中文目录名也读不出来。
// 一个进程里会连着问 git 好几件事（路径、HEAD、读树、写树）：几份检查点加起来十几次 git，
// 每次都是三十到八十毫秒的启动。GIT_OPTIONAL_LOCKS=0 关掉「顺手刷新一下索引」那一步；
// 调用点本身也尽量并成一次（见 snapshot 里的 rev-parse）：量范围是记账前的常客，不该比记账还贵。
const git = (root, args, env = {}) =>
  launchSync("git", ["-c", "core.quotepath=false", ...args], {
    cwd: root,
    encoding: "utf8",
    timeout: 120000,
    env: { ...process.env, GIT_OPTIONAL_LOCKS: "0", ...env },
  });

// 这个工作区能不能做检查点：不是 git 仓库就什么都量不出来。
export const hasGit = (root) => git(root, ["rev-parse", "--git-dir"]).status === 0;

// HEAD 可能还不存在（空仓库）：这时第一个检查点没有父，就是一个 root commit。
export const headOf = (root) => {
  const one = git(root, ["rev-parse", "--verify", "HEAD"]);
  return one.status === 0 ? one.stdout.trim() : null;
};

// 临时 index 放仓库内部（.git/deed-index）：那里面的文件永远不会被 add，
// 也不用为了躲开它去写 .gitignore——工作区里不多一个字。
// 路径与 HEAD 一次问完：两次 rev-parse 就是两次 git 启动，而它们回答的是同一类问题。
const bothRefs = (root) => {
  const one = git(root, ["rev-parse", "--git-path", "deed-index", "--verify", "HEAD"]);
  if (one.status !== 0) {
    const pathOnly = git(root, ["rev-parse", "--git-path", "deed-index"]);
    return { indexPath: pathOnly.status === 0 ? pathOnly.stdout.trim() : "", head: null };
  }
  const [indexPath = "", head = ""] = one.stdout.trim().split(/\r?\n/u);
  return { indexPath, head: head || null };
};

const indexPathOf = (root, shown) =>
  shown ? path.resolve(root, shown) : path.join(root, ".git", "deed-index");

const indexOf = (root) => indexPathOf(root, bothRefs(root).indexPath);
// 临时 index 自己也在工作区里：不排掉的话，每次快照都会把它当成一个新文件。

// 拍一次：返回 { sha, paths, adds, dels }。parent 缺省时取 HEAD；连 HEAD 都没有就用空树起底。
export function snapshot(root, { parent, paths = [], message = "deed checkpoint" } = {}) {
  if (!hasGit(root)) throw new Error("这里不是 git 仓库：没有检查点就没有范围");
  const asked = bothRefs(root);
  const index = indexPathOf(root, asked.indexPath);
  fs.mkdirSync(path.dirname(index), { recursive: true });
  const env = { GIT_INDEX_FILE: index };
  const base = parent ?? asked.head;
  const seeded = base ? git(root, ["read-tree", base], env) : git(root, ["read-tree", "--empty"], env);
  if (seeded.status !== 0) throw new Error("检查点起底失败：" + (seeded.stderr || "").trim());
  // 不带 pathspec：ignored 的路径自动跳过（显式写 "." 反而会让 git 为被忽略的目录报错）。
  const taken = added(root, env, paths);
  ownDir(root, index, env);
  const tree = git(root, ["write-tree"], env);
  if (tree.status !== 0) throw new Error("检查点写成树失败：" + (taken.stderr || tree.stderr || "").trim());
  const treeSha = tree.stdout.trim();
  const commit = base
    ? git(root, ["commit-tree", treeSha, "-p", base, "-m", message], env)
    : git(root, ["commit-tree", treeSha, "-m", message], env);
  if (commit.status !== 0) throw new Error("检查点落成对象失败：" + (commit.stderr || "").trim());
  const sha = commit.stdout.trim();
  // 第一个检查点（没有父）数的是它自己带了哪些文件，不是「与谁比多了什么」。
  const stat = base ? diffStat(root, base, sha, paths) : { paths: listTree(root, sha), adds: 0, dels: 0 };
  // 起底那一个提交：第一条条目没有"上一个检查点"时，它的起点用这一棵的父——
  // 盘上已经改好、还没落到哪条条目名下的东西，由它认领（§17.1 的找补路）。
  return { sha, parent: base, ...stat };
}

// 检查点量的是工作区，不是 deed 自己：.deed/ 里的账本、清单、锁都是这一次记账的产物，
// 把它们算进范围，每一条交付都会带着一串账本路径（那是记名的噪声，不是活）。
// 加完之后从临时 index 里摘掉 .deed：不动工作区，也不碰项目自己的暂存区。
const ownDir = (root, index, env) => git(root, ["rm", "-r", "--cached", "--quiet", "--ignore-unmatch", "--", ".deed"], env);

// 工作区此刻那一棵树的 sha：不落 commit、不碰暂存区，只回答「这份字节是哪一份」。
// --run 拿它当"同一份字节"的标记：同一条命令同一个 sha，就没必要再跑一遍。
// 收文件：先按严格的一档收；有文件读不动（被别的进程独占）时退到 git 的 --ignore-errors，
// 跳过后继续——那几份这次不称，范围里没有它，但整批不必为空。参数位置要知道：
// 选项必须写在 " -- " 之前，写在后头会被当成路径。
// 跳过的文件不会让这一批停下：判成功的标准是 write-tree 成了没有，不是 add 的退出码
// （git 在 --ignore-errors 下仍然以非零退出，那一档的意义正是"带着缺口往下走"）。
const added = (root, env, paths) => {
  const base = ["add", "-A"];
  const withPaths = (segs) => (paths.length === 0 ? segs : [...segs, "--", ...paths]);
  const strict = git(root, withPaths(base), env);
  if (strict.status === 0) return strict;
  return git(root, withPaths([...base, "--ignore-errors"]), env);
};

export function workingTreeSha(root) {
  if (!hasGit(root)) throw new Error("这里不是 git 仓库：没有树就没有字节标记");
  const index = indexOf(root);
  fs.mkdirSync(path.dirname(index), { recursive: true });
  const env = { GIT_INDEX_FILE: index };
  const base = headOf(root);
  const seeded = base ? git(root, ["read-tree", base], env) : git(root, ["read-tree", "--empty"], env);
  if (seeded.status !== 0) throw new Error("树起点取不出来：" + (seeded.stderr || "").trim());
  const taken = added(root, env, []);
  ownDir(root, index, env);
  const tree = git(root, ["write-tree"], env);
  if (tree.status !== 0) throw new Error("写出树失败：" + (taken.stderr || tree.stderr || "").trim());
  return tree.stdout.trim();
}

// 两个检查点之间动了哪些路径、增删多少行。只数，不读内容。
export function listTree(root, sha) {
  const one = git(root, ["ls-tree", "-r", "--name-only", sha]);
  return one.status === 0 ? one.stdout.split("\n").filter(Boolean) : [];
}

export function diffStat(root, from, to, paths = []) {
  const span = [from, to, "--", ...paths];
  const num = git(root, ["diff", "--numstat", ...span]);
  const out = { paths: [], adds: 0, dels: 0 };
  if (num.status !== 0) return out;
  for (const line of num.stdout.split("\n")) {
    if (!line.trim()) continue;
    const [a, d, file] = line.split("\t");
    if (!file) continue;
    out.paths.push(file);
    out.adds += Number(a) || 0;
    out.dels += Number(d) || 0;
  }
  return out;
}

// 逐行内容：只在有人要看的时候现取，账本里永远只存 sha 与清单。
export function diffOf(root, from, to, paths = []) {
  const one = git(root, ["diff", "--no-color", from, to, "--", ...paths]);
  return one.status === 0 ? one.stdout : "";
}

// 把对象挂到自己的 ref 上：不挂的话它会被 git gc 当垃圾收走，账本就指着一片虚空。
export function pin(root, name, sha) {
  const ref = "refs/deed/ck/" + String(name).replace(/[^\w.-]/gu, "_");
  const one = git(root, ["update-ref", ref, sha]);
  return one.status === 0 ? ref : null;
}

// 工作区现在与某个检查点差多少（不看账本，只看盘）：用来发现「没有条目时的改动」。
export function drift(root, from) {
  if (!hasGit(root)) return null;
  const index = indexOf(root);
  fs.mkdirSync(path.dirname(index), { recursive: true });
  const env = { GIT_INDEX_FILE: index };
  const base = from ?? headOf(root);
  if (!base) return { paths: [], adds: 0, dels: 0, sha: null };
  git(root, ["read-tree", base], env);
  git(root, ["add", "-A"], env);
  const tree = git(root, ["write-tree"], env);
  if (tree.status !== 0) return null;
  return { ...diffStat(root, base, tree.stdout.trim()), sha: tree.stdout.trim() };
}
