// policy/task: 条目的查询与排序——这一期有哪些、各在什么状态、上一次交给了什么。


// 清单、状态与面板印的顺序是同一件事：先按编号（T1 < T2 < T10）。
// 旧账本里带 order 的条目仍按那个数排——那是当年写下的先后，读得回来；
// 新条目不再领号：顺序就是清单的行序，账本不记「它排第几」。
export const numberOf = (id) => Number(String(id).replace(/^\D+/u, "")) || 0;
export const byOrder = (tasks) =>
  [...tasks].sort((a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER) || numberOf(a.id) - numberOf(b.id) || a.id.localeCompare(b.id));


export const tasksIn = (session, segment) =>
  byOrder(session.tasks.filter((one) => (segment ? one.segment === segment.id : true)));


export function countIn(session, segment) {
  const tasks = tasksIn(session, segment);
  const count = { total: tasks.length, todo: 0, done: 0, accepted: 0, deferred: 0, dropped: 0 };
  for (const task of tasks) count[task.status] += 1;
  return count;
}


// 一条交付能不能被复核：它要么带着当场跑过的命令与那次数，要么带着当场能跑出来的现象
// （期望：<命令> => <要看到的话>，submit 记账前真跑过）。两样都没有时，那句话可以是真话，
// 但账本里没有东西能核它——清单上标 †，交付那一刻也说出来。这个判断只在这里写一遍。
export const reproducible = (proof) =>
  Boolean(proof) && (Boolean(proof.run) || (proof.expects ?? []).length > 0);

// 一条交付什么也没指着——答案只有一份，在 core/events/work-done.mjs 的 pointsAt
// （写侧用它拒人，这里只是它的反话）。从前两处各写一份、对"只有 run 没有期望"的行
// 说法相反：写侧拒、签收侧放行。
export const pointsAtNothing = (proof) => !pointsAt(proof);


// 复核得靠内容：要审的段里，每条现行交付都得指着点什么。
export const unpinned = (session, segment) =>
  tasksIn(session, segment)
    .filter((one) => one.status === "done" || one.status === "accepted")
    .filter((one) => {
      const claim = one.evidence[one.evidence.length - 1];
      return Boolean(claim) && pointsAtNothing(claim);
    });
import { pointsAt } from "../events/work-done.mjs";
