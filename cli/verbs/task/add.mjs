// cli/verbs/task/add.mjs：新增一条。领号、进这一段、把起点检查点记下来，然后重画清单。
import { lastCheckpoint, startFor } from "../../../core/facts/checkpoint.mjs";
import { sessionById } from "../../../core/mechanisms/executors/session.mjs";
import { snap } from "../../submit/checkpoint.mjs";
import { ROOT, fail, targetSession, transact } from "../../session.mjs";
import { openFor, redraw } from "./shared.mjs";

export default function add({ flags, words, before, one }) {
  const title = String(words[1] ?? "").trim();
  const criteria = String(flags.criteria ?? "").trim();
  if (!title) fail("条目要有标题：deed task add \"要消掉的那个现象\" --criteria '期望：…'");
  if (!criteria) fail("条目要有标准：--criteria '期望：npm test => 129 pass'（或 看：\"…\"）；没有标准就不算一件事");
  // 起点与 submit 一样：上一个检查点。开工前盘上已经改好、还没落到谁名下的东西，由这一条认领。
  const shot = snap(ROOT, one, "deed task add", before.project ?? null);
  // 起点走 core 那条链（上一个检查点 → 快照的父 → 空树）：与 submit 落到同一个范围。
  const from = startFor(lastCheckpoint(one), shot.parent);
  const segment = openFor(before, one);
  const { doc: after } = transact(flags, (doc) => {
    const now = targetSession(doc, flags);
    const id = "T" + (Number(now.tasks.reduce((max, t) => Math.max(max, Number(String(t.id).slice(1))), 0)) + 1);
    return {
      k: "task.add",
      s: now.id,
      id,
      title,
      criteria,
      files: [],
      ck: { sha: shot.sha, from },
      source: flags.from ? String(flags.from) : null,
      ...(flags.background ? { background: String(flags.background) } : {}),
      ...(segment ? { segment } : {}),
    };
  });
  const home = sessionById(after, one.id);
  redraw(home);
  const added = home.tasks.at(-1);
  console.log("条目 · " + added.id + " · " + added.title + " · " + added.segment);
  console.log("  标准 · " + added.criteria);
}