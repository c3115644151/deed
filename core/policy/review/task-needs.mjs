// policy/review/task-needs: 一条交付落在哪——真的碰过的路径与声明过的路径一样算。
// What the work touched counts as much as what it declared: a task may not
// step out of review by describing itself as documentation.
//
// 这里原来还有一问：「这份交付称不称得出多大」，称不出的按要审算。字节撤了之后它没有输入了，
// 而它挡的那件事（删掉一个文件、说不清原来多大）由「删也算动、动过就要看路径」已经拦住。
import { escapes, matchesAny } from "../../facts/paths.mjs";

const filesOf = (task) => [...new Set([...(task.files ?? []), ...(task.changed ?? [])])];

export function taskNeedsReview(task, policies) {
  const files = filesOf(task);
  if (files.length === 0) return true;
  if (files.some(escapes)) return true;
  if (matchesAny(files, policies.required)) return true;
  // 全落在免审路径上才免审；有一条不在，就要审。
  return !files.every((file) => matchesAny([file], policies.exempt));
}
