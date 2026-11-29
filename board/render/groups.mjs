// groups: 一段里那四组条目怎么摆。「已完成」「撤回或放弃」只报数，号列在那一行里，点开才逐条。
// 一段走过几十条之后，把做完的逐条铺开只是把要做的那一条推远；这不改它们还在的事实。

import { taskRow } from "./taskcard.mjs";

const settledNames = new Set(["settled", "closed"]);

export const groupBlock = (group, zone, anchors, session) => {
  const head = '<p class="tgroup" data-group="' + group.key + '">' + group.label + " · " + group.tasks.length + " 条</p>";
  if (group.tasks.length === 0) return "";
  const rows = group.tasks.map((task) => taskRow(task, zone, anchors, session)).join("");
  if (!settledNames.has(group.key)) return head + rows;
  const ids = group.tasks.map((task) => task.id).join(" ");
  return (
    '<details class="tfold" data-group="' + group.key + '"><summary class="tgroup">' + group.label + " · " +
    group.tasks.length + " 条 · " + ids + "</summary>" + rows + "</details>"
  );
};
