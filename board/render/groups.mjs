// groups: 一段里那几组条目怎么摆。
// 做完的照样逐条摆出来（一条一行，点开看标准与交付）：把它们折成一行号码之后，
// 屏上就只剩「还没做的」，一段做过什么反而要按三次才看得见。

import { taskRow } from "./taskcard.mjs";

// 只有「撤回或放弃」收成一行：那些条目已经不在这一段的工作里，
// 留着它们的号是为了能追到「这条为什么没做」，不是为了让人一条条读。
const settledNames = new Set(["closed"]);

export const groupBlock = (group, zone, anchors, session) => {
  if (group.tasks.length === 0) return "";
  const head = '<p class="tgroup" data-group="' + group.key + '">' + group.label + " · " + group.tasks.length + " 条</p>";
  const rows = group.tasks.map((task) => taskRow(task, zone, anchors, session)).join("");
  if (!settledNames.has(group.key)) return head + rows;
  const ids = group.tasks.map((task) => task.id).join(" ");
  return (
    '<details class="tfold" data-group="' + group.key + '"><summary class="tgroup">' + group.label + " · " +
    group.tasks.length + " 条 · " + ids + "</summary>" + rows + "</details>"
  );
};
