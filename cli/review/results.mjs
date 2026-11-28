// cli/review/results.mjs
// 逐条判定读成什么：--result 的写法、--result-all 怎么摊到这一段的每一条，
// 以及每条判定必须落在这一段里。
//
// 纯的：不读盘、不写盘、不印话。判定不成立时抛出哨兵，由 decided 收成一句拒绝——
// 拒绝仍是同一个位置、同一句话。

import { tasksIn } from "../../core/policy/task.mjs";
import { decided, refuse } from "./refusal.mjs";

const KNOWN = ["met", "unmet", "unknown"];
const SHAPE = /^([A-Za-z0-9]+)=([a-z]+)(?::(.+))?$/u;

// 一条 --result 的形状：T1=met 或 T2=unmet:为什么。判定只认这三个词。
const row = (raw) => {
  const matched = SHAPE.exec(String(raw).trim());
  if (!matched)
    refuse("--result 的写法是 T1=met 或 T2=unmet:为什么（判定只有 met／unmet／unknown）：" + raw);
  const [, id, judged, note] = matched;
  if (!KNOWN.includes(judged)) refuse("--result 的判定只有 met／unmet／unknown：" + raw);
  return { id, verdict: judged, note: note ?? null };
};

// --result-all 给全体一个判定，逐条的写在后面改口：不合格通常只有一两条要退，
// 其余全是 met；只写「全体 met + 那一条 unmet」比写六十行逐条判定诚实得多。
export const segmentResults = ({ result, bulk, session, seg }) =>
  decided(() => {
    if (bulk !== undefined && !KNOWN.includes(String(bulk)))
      refuse("--result-all 只认 met／unmet／unknown：" + bulk);
    const sheet = tasksIn(session, seg);
    const overridden = new Map(result.map((raw) => [String(raw).split("=")[0].trim(), raw]));
    const rawResults =
      bulk === undefined
        ? result
        : sheet
            .map((task) => overridden.get(task.id) ?? task.id + "=" + String(bulk))
            .concat(
              [...overridden.keys()]
                .filter((id) => !sheet.some((task) => task.id === id))
                .map((id) => overridden.get(id)),
            );
    const results = rawResults.map((raw) => {
      const one = row(raw);
      const task = session.tasks.find((candidate) => candidate.id === one.id);
      if (!task) refuse("会话 " + session.id + " 里没有 " + one.id);
      if (task.segment !== seg.id)
        refuse(one.id + " 不在段 " + seg.id + " 里（它在 " + task.segment + "），结论只能判这一段的条目");
      return one;
    });
    return { results };
  });
