// cli/review-body.mjs
// 一份结论长成什么样、立不立得住。这份文件只回答一个问题：把 --result / --result-all /
// --rework / --why 读成账本要的那几条判定，或者说出第一句拒绝。
//
// 纯的：不读盘、不写盘、不印话。清单在不在、角色包在不在、这一段在清单之后动没动，
// 由 cli/verbs/review.mjs 在调用之前问完——那些是"此刻能不能落结论"，是命令外壳的事。
// 这里只知道：要落的那份结论里，每条判定是否成立。
//
// 拒绝仍停在同一个位置：本地抛哨兵，出口接住，收成 refusals[0]。所以先后与文案
// 与从前一样——只是从前它印一行、置退出码，现在它是一句交回去的话。

import { settledSince } from "../core/facts/task.mjs";
import { tasksIn } from "../core/policy/task.mjs";


class VerdictRefused {
  constructor(message) {
    this.message = message;
  }
}
const refuse = (message) => {
  throw new VerdictRefused(message);
};

// 期审的结论：整期一句话，不合格时点名段。段号得在这一期里——点错了名，
// 那一句结论就没有落点。findings 与 rework 由 verb 读完开关交进来（那一步是 parse）。
export const periodVerdict = ({ verdict, why, findings, rework, segments }) => {
  try {
    if (verdict === "fail") {
      if (rework.length === 0) refuse("期审不合格要点名段号：--rework S02.7（那一段的前提不成立了）");
      if (!why) refuse('期审不合格要说清为什么：--why "一句话总结"');
      for (const id of rework)
        if (!segments.some((one) => one.id === id))
          refuse(id + " 不是这一期的段（期审点名的是段号）：" + segments.map((one) => one.id).join("、"));
    } else if (rework.length > 0) {
      refuse("--rework 只跟 --verdict fail 一起用");
    }
    return { findings, rework, refusals: [] };
  } catch (err) {
    if (err instanceof VerdictRefused) return { refusals: [err.message] };
    throw err;
  }
};

// 段审的结论。--result-all 给全体一个判定，逐条的写在后面改口；--rework 只跟 fail 一起用；
// 通过或不通过都要逐条有判定。判定只认这一段里的条目：别的段的条目在这里判不了。
export const segmentVerdict = ({ verdict, why, result, bulk, findings, rework, session, seg, onSheet }) => {
  try {
    // 按条落下：每条标准一个判定，判定里带着它判的那几份字节。pass 要求这一段每条都有判定——
    // "通过了"这句话不该盖着一张没人看过的条目。
    if (bulk !== undefined && !["met", "unmet", "unknown"].includes(String(bulk)))
      refuse("--result-all 只认 met／unmet／unknown：" + bulk);
    // --result-all 给全体一个判定，逐条的写在后面改口——不合格通常只有一两条要退，
    // 其余全是 met；只写「全体 met + 那一条 unmet」比写六十行逐条判定诚实得多。
    const overridden = new Map(
      result.map((raw) => [String(raw).split("=")[0].trim(), raw]),
    );
    const rawResults =
      bulk !== undefined
        ? tasksIn(session, seg)
            .map((task) => overridden.get(task.id) ?? task.id + "=" + String(bulk))
            .concat([...overridden.keys()].filter((id) => !tasksIn(session, seg).some((task) => task.id === id)).map((id) => overridden.get(id)))
        : result;
    const results = rawResults.map((raw) => {
      const matched = /^([A-Za-z0-9]+)=([a-z]+)(?::(.+))?$/u.exec(String(raw).trim());
      if (!matched)
        refuse('--result 的写法是 T1=met 或 T2=unmet:为什么（判定只有 met／unmet／unknown）：' + raw);
      const [, id, judged, note] = matched;
      if (!["met", "unmet", "unknown"].includes(judged))
        refuse("--result 的判定只有 met／unmet／unknown：" + raw);
      const task = session.tasks.find((one) => one.id === id);
      if (!task) refuse("会话 " + session.id + " 里没有 " + id);
      if (task.segment !== seg.id) refuse(id + " 不在段 " + seg.id + " 里（它在 " + task.segment + "），结论只能判这一段的条目");
      return { id, verdict: judged, note: note ?? null };
    });
    // 一条结论要么放行，要么说清哪几条要重做。不合格而不点名，接到结论的人
    // 只能回来猜——那是把判断留给没看过活的人。
    if (verdict === "fail") {
      if (rework.length === 0) refuse("不合格要点名要重做的条目：--rework T1,T2（不点名的结论没人能接）");
      if (!why) refuse('不合格要说清为什么：--why "一句话总结"（具体问题写在 --finding 里）');
    } else if (rework.length > 0) {
      refuse("--rework 只跟 --verdict fail 一起用：pass 的意思是这一段过了，没有要退回的条目");
    }
    // 通过或不通过都要逐条有判定：没退回的那些在这一次里是 met，下一次重审沿用它，
    // 不必把整段再判一遍。自上次判定以来没动过的条目（清单里"判定沿用"那一节）
    // 可以不写——它那一判还是对它下的。
    {
      const judged = new Set(results.map((one) => one.id));
      const bare = tasksIn(session, seg)
        .filter((task) => onSheet === null || onSheet.has(task.id))
        .filter((task) => task.status !== "dropped" && task.status !== "deferred")
        .filter((task) => !judged.has(task.id))
        .filter((task) => settledSince(session, task) === null)
        .map((task) => task.id);
      if (bare.length > 0)
        refuse(
          (verdict === "pass" ? "pass " : "不合格") +
            "要每条都判过：" + bare.join("、") + " 还没有判定（--result " + bare[0] + "=met 这样逐条写；" +
            "清单里「判定沿用」那一节可以不写）",
        );
    }
    // 上一份不合格点名的条目里，被放弃的那些没有交付可结清：结论不是"改好了"，
    // 而是"这件事改主意不做了"。在落结论的地方说出来，下一个读账本的人才知道。
    const standing = session.reviews.filter(
      (one) => one.voidedAt === null && one.scope === "segment" && one.segment === seg.id,
    ).slice(-1)[0];
    const gaveUp = verdict === "pass" && standing && standing.verdict === "fail"
      ? (standing.rework ?? [])
          .map((id) => session.tasks.find((one) => one.id === id))
          .filter((one) => one && one.status === "dropped")
      : [];
    return { results, findings, rework, gaveUp, refusals: [] };
  } catch (err) {
    if (err instanceof VerdictRefused) return { refusals: [err.message] };
    throw err;
  }
};
