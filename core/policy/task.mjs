// policy/task: 条目的查询与排序——这一期有哪些、各在什么状态、上一次交给了什么。


// 清单、状态与面板印的顺序是同一件事：先是「写过先后的」，按那个数；没写过的按编号（T1 < T2 < T10）跟在后面。
// 「没写过」不等于「排在最后面」：一条说「我排第 3」的条目落到第 3 位，而不是跳到最前面——
// 拿 MAX_SAFE_INTEGER 填没写过的那种写法正好把语义弄反（第 1 版起就错了，第 60 版之前没有写先后的人，所以看不出来）。
export const numberOf = (id) => Number(String(id).replace(/^\D+/u, "")) || 0;
export const byOrder = (tasks) => {
  const base = (a, b) => numberOf(a.id) - numberOf(b.id) || a.id.localeCompare(b.id);
  // 「排到第 N 位」是相对位置，不是绝对槽位：在按号排好的那支里把它挪到第 N 个位置上，其余顺延。
  // 这样「挪到最后」「挪到最前」都成立，也不会出现两条抢同一个槽。写过先后的条目按它们自己
  // 说的先后依次挪（先写的那条先到位），结果与插入顺序无关。
  const out = [...tasks].sort(base);
  const moves = [...tasks]
    .filter((one) => one.order != null)
    .sort((a, b) => a.order - b.order || base(a, b));
  for (const task of moves) {
    const from = out.indexOf(task);
    if (from < 0) continue;
    out.splice(from, 1);
    const at = Math.max(0, Math.min(out.length, (task.order ?? 1) - 1));
    out.splice(at, 0, task);
  }
  return out;
};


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
