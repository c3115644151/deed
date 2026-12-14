// cli/verbs/diff.mjs：一条条目到底动了什么——逐行，从 git 现取。
//
// 账本里只有两个 sha 与一份路径清单；内容永远现读，所以它不会过期，
// 也不会因为账本长了多少而变慢。
import { read } from "../command.mjs";
import { ROOT, targetSession } from "../session.mjs";
import { startOf, endOf } from "../../core/facts/checkpoint.mjs";
import { diffOf, diffStat } from "../../lib/checkpoint.mjs";

export default read("diff", ({ doc, flags, words }) => {
  const id = words[0];
  if (!id) throw new Error("deed diff 后面要跟条目号：deed diff T188");
  const one = targetSession(doc, flags);
  const task = (one?.tasks ?? []).find((t) => t.id === id);
  if (!task) throw new Error("账本里没有 " + id);
  const from = startOf(task);
  const to = endOf(task);
  if (!from) throw new Error(id + " 没有起点检查点：它是旧账本里的条目，拍不出范围");
  if (!to) throw new Error(id + " 还没有交付：范围要等勾上、记账那一刻才落下来");
  const stat = diffStat(ROOT, from, to);
  // 机器那一侧：同一份结果给成一行 JSON（路径与加减行数；逐行那段在 text 里）。
  if (flags.json) {
    console.log(JSON.stringify({ id, title: task.title, from, to, paths: stat.paths ?? [], adds: stat.adds ?? 0, dels: stat.dels ?? 0 }));
    return;
  }
  console.log("条目 · " + id + " · " + task.title);
  console.log("  范围 " + from.slice(0, 8) + " → " + to.slice(0, 8) + " · " + stat.paths.length + " 个文件 · +" + stat.adds + " −" + stat.dels);
  const text = diffOf(ROOT, from, to);
  if (text.trim()) console.log(text.replace(/\s+$/u, ""));
});
