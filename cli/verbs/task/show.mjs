// cli/verbs/task/show.mjs：只读地看一条（或这一段）——不写账本，也不重画清单。
import { takingSegment } from "../../../core/policy/segment.mjs";
import { tasksIn } from "../../../core/policy/task.mjs";
import { fail } from "../../session.mjs";

const NEXT = {
  deferred: (task) =>
    "  下一步 · 这一次做掉：deed task done " + task.id + " --claim \"…\"；确定不做：deed task drop " + task.id + " --why \"为什么\"",
  todo: (task) => "  下一步 · 交付：deed task done " + task.id + " --claim \"跑了什么、结果几比几\"",
};

const printOne = (task) => {
  const proof = task.evidence?.at(-1) ?? null;
  console.log(task.id + " · " + task.title + " · " + task.status + " · " + task.segment);
  console.log("  标准 · " + task.criteria);
  if (task.claim) console.log("  领走 · " + task.claim.worker + " · " + (task.claim.paths ?? []).join("、"));
  if (proof) console.log("  交付 · " + proof.claim + (proof.run ? " · 运行 " + proof.run.command + " 退出 " + proof.run.exit : ""));
  if (task.deferredWhy) console.log("  延后 · " + task.deferredWhy);
  const next = NEXT[task.status];
  if (next) console.log(next(task));
};

export default function show({ flags, words, one }) {
  const id = String(words[1] ?? "").trim();
  const here = tasksIn(one, id ? null : takingSegment(one) ?? one.segments.at(-1) ?? null);
  const want = id ? here.filter((task) => task.id === id) : here;
  if (want.length === 0)
    fail(id ? "这一段里没有 " + id + "：有的是 " + (here.map((task) => task.id).join("、") || "（一条都没有）") : "这一段还没有条目：deed task add \"标题\" --criteria '期望：…'");
  for (const task of want) printOne(task);
  if (flags.json) console.log(JSON.stringify(want.map((task) => ({ id: task.id, title: task.title, status: task.status, segment: task.segment, criteria: task.criteria, claim: task.claim ?? null }))));
}