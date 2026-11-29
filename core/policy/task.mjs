// policy/task: 条目的查询与排序——这一期有哪些、各在什么状态、上一次交给了什么。


// 清单、状态与面板印的顺序是同一件事：先按条目自己写的「先后」，没写的排在后面，
// 其余的按写下的次序。顺序只是读起来的样子，它不进门、也不进结论。
export const byOrder = (tasks) =>
  [...tasks].sort((a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER));


export const tasksIn = (session, segment) =>
  byOrder(session.tasks.filter((one) => (segment ? one.segment === segment.id : true)));


export function countIn(session, segment) {
  const tasks = tasksIn(session, segment);
  const count = { total: tasks.length, todo: 0, done: 0, accepted: 0, deferred: 0, dropped: 0 };
  for (const task of tasks) count[task.status] += 1;
  return count;
}


// The last delivery inside a segment. A conclusion older than this answered an
// earlier version of the work, so it stops counting as a conclusion.
export const lastDelivery = (session, segment) => {
  const times = tasksIn(session, segment)
    .flatMap((one) => [
      ...one.evidence.map((proof) => proof.at),
      ...(one.undone ?? []).map((gone) => gone.at),
    ])
    .sort();
  return times[times.length - 1] ?? null;
};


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
