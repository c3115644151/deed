// memo: 备忘录——装不进本会话的东西先记在这里，做完手头这件再统一处置。
//
// 它不是账本：不进事件、不参与任何判断，只是一份在工作区里的文件（.deed/memo.md）。
// 提醒只在一个地方出现——开新会话那一刻；别的节点一律不出声（D69、D80）。

import fs from "node:fs";
import path from "node:path";

export const memoPath = (root) => path.join(root, ".deed", "memo.md");

// 读回来的只是那几条正文：文件头那行说明不算一条备忘。
export const readMemo = (root) => {
  const file = memoPath(root);
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, "utf8")
    .split(/\r?\n/u)
    .filter((one) => one.startsWith("- "))
    .map((one) => one.slice(2).trim())
    .filter((one) => one !== "");
};

const HEAD = "# 备忘\n\n<!-- 装不进本会话的东西先记在这里：一条一行，做完手头这件再统一处置。-->\n";

export const addMemo = (root, text) => {
  const file = memoPath(root);
  const body = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : HEAD;
  const next = body.trimEnd() + "\n- " + text + "\n";
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, next, "utf8");
  return readMemo(root);
};

// 开新会话那一刻的一句话：有正文才说，说一次就够，不挡任何一步。
export const memoReminder = (root) => {
  const rows = readMemo(root);
  return rows.length === 0 ? null : "备忘 · 还有 " + rows.length + " 条（deed memo 看，处置完 --clear）";
};

export const clearMemo = (root) => {
  const file = memoPath(root);
  if (fs.existsSync(file)) fs.rmSync(file);
};
