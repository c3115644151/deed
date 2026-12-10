// session-dir: 一份档案在盘上住在哪，以及它那几个文档的路径。
//
// 三阶段各有一个住处：讨论（速记、计划）、执行（清单）、验收（清单、角色包、结论）。
// 目录名是派生出来的——账本只认编号，名字变了就把目录 git mv 过去，账本一个字不动。
import fs from "node:fs";
import path from "node:path";
import { paths } from "./store.mjs";

// 名字进文件名：去掉各系统都不收的字符，空白折成短横，长过 40 字就截断（名字本来就限 40）。
export const slugOf = (name) =>
  String(name ?? "")
    .replace(/[\\/:*?"<>|]/gu, "-")
    .replace(/[\u0000-\u001f]/gu, "-")
    .replace(/\s+/gu, "-")
    .replace(/-+/gu, "-")
    .replace(/^-|-$/gu, "")
    .slice(0, 40);

// 没定名之前它就只有编号——档案在定名之前已经能被指到，只是还不好检索。
export const dirNameOf = (session) => {
  const slug = slugOf(session?.name?.text);
  return slug ? session.id + "--" + slug : String(session?.id ?? "");
};

export const dirOf = (root, session) => path.join(paths(root).sessions, dirNameOf(session));

export const notesOf = (root, session) => path.join(dirOf(root, session), "discuss", "notes.md");
export const planOf = (root, session) => path.join(dirOf(root, session), "discuss", "plan.md");
export const tasksOf = (root, session) => path.join(dirOf(root, session), "execute", "tasks.md");
export const acceptOf = (root, session) => path.join(dirOf(root, session), "accept");

// 三阶段的目录先建好：agent 往里写东西之前，路就在那儿。
export const ensureNotes = (root, session) => {
  const file = notesOf(root, session);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (!fs.existsSync(file)) fs.writeFileSync(file, "# 这一期的速记\n\n", "utf8");
  return file;
};

// 速记是不是只有标题：空文件可以存在，但它是「没有讨论」的事实，不是「讨论完了」。
// 只认非空、非标题、非注释的行；一行字也算讨论留下的东西。
export const notesHasContent = (root, session) => {
  const file = notesOf(root, session);
  try {
    const text = fs.readFileSync(file, "utf8")
      .replace(/<!--[\s\S]*?-->/gu, "")
      .split(/\r?\n/u)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"));
    return text.length > 0;
  } catch {
    return false;
  }
};

export const ensureSessionDirs = (root, session) => {
  const dir = dirOf(root, session);
  fs.mkdirSync(path.join(dir, "discuss"), { recursive: true });
  fs.mkdirSync(path.join(dir, "execute"), { recursive: true });
  fs.mkdirSync(path.join(dir, "accept"), { recursive: true });
  return dir;
};

// 定名之后目录跟着改：旧名 → 新名。改名是盘上的事，账本只记编号。
// 目标目录已经在了（先建了新目录再改名）时，把旧目录里的东西并过去、再删掉旧目录：
// 两份同号目录并存比改名失败更难查——读的人不知道哪一份是真的。
const moveInto = (from, to) => {
  for (const name of fs.readdirSync(from)) {
    const src = path.join(from, name);
    const dst = path.join(to, name);
    if (fs.existsSync(dst)) {
      if (fs.statSync(src).isDirectory() && fs.statSync(dst).isDirectory()) moveInto(src, dst);
      continue;
    }
    fs.renameSync(src, dst);
  }
};

export const syncName = (root, session) => {
  const want = dirOf(root, session);
  const base = paths(root).sessions;
  let siblings = [];
  try {
    siblings = fs.readdirSync(base).filter((one) => one === session.id || one.startsWith(session.id + "--"));
  } catch {
    siblings = [];
  }
  const stale = siblings.filter((one) => path.join(base, one) !== want);
  if (!fs.existsSync(want) && stale.length > 0) fs.mkdirSync(want, { recursive: true });
  for (const name of stale) {
    const old = path.join(base, name);
    try {
      moveInto(old, want);
      fs.rmSync(old, { recursive: true, force: true });
    } catch {
      /* 改不动就让检查去报，不在这里抛：名字已经进账本了 */
    }
  }
  return ensureSessionDirs(root, session);
};
