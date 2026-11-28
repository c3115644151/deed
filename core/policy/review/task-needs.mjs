// policy/review/task-needs: 一条交付落在哪——真的碰过的路径与声明过的路径一样算。
// What the work touched counts as much as what it declared: a task may not
// step out of review by describing itself as documentation.
import { escapes, matchesAny } from "../../facts/paths.mjs";
import { weighedUp } from "./weight.mjs";

const filesOf = (task) => [...new Set([...(task.files ?? []), ...(task.changed ?? [])])];

export function taskNeedsReview(task, policies) {
  const files = filesOf(task);
  if (files.length === 0) return true;
  if (files.some(escapes)) return true;
  if (matchesAny(files, policies.required)) return true;
  if (weighedUp(task, policies.limits)) return true;
  // 小改动才谈得上免审：声明过的路径之外，规模由数得出来的事实说话。
  return !files.every((file) => matchesAny([file], policies.exempt));
}
