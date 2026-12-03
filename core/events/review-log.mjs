// events/review-log: 结论这一行本身——看的是哪一段、谁判的、判成什么、对着哪份清单。
// 逐条判定与放弃理由见 review-results；清单与撤回见 review-brief。
import { need, MEANING, meaningOf } from "./shape.mjs";
import { resultsShape, gaveUpShape } from "./review-results.mjs";

export const KINDS = ["review.log"];

export const VALIDATE = {
  "review.log": (ev, meaning) => {
      if (ev.scope === "session" && meaningOf(ev) >= MEANING.noWholeReview && meaningOf(ev) < MEANING.periodReview)
        throw new Error("审查结论落在段上：那一版里整期上没有第二份结论（签收只看各段的结论与条件）");
      // 第 52 版起期审整层撤掉：整期结论只读历史，不再产生新的。
      if (ev.scope === "session" && meaning >= MEANING.skipVerdict)
        throw new Error("审查结论落在段上：期审（--all）已经撤掉，旧行照读");
      if (ev.scope !== "session") need(ev, "segment");
      need(ev, "by");
      need(ev, "verdict");
      if (!["pass", "fail", "skip"].includes(ev.verdict))
        throw new Error(`审查结论只能是 pass、fail 或 skip：${ev.verdict}`);
      // skip 是第 52 版才有的结论；更早的行按它们当时的样子读。
      if (ev.verdict === "skip" && meaning < MEANING.skipVerdict)
        throw new Error("审查结论那一版只有 pass 或 fail：skip 写在含义第 52 版之后");
      // 第 52 版起要退回的条目由 unmet 推出来：不再单独写 rework。
      if (meaning >= MEANING.skipVerdict && ev.rework !== undefined)
        throw new Error("review.log 的 rework 由 unmet 的 results 推出来，不再单独写");
      need(ev, "brief");
      // 清单在账本外面，判决只对着「发出去的那一份」成立（review.brief 记了它的路径与 sha256）。
      // 结论行不再自带指纹：指纹那套已经删掉（DESIGN 133），这里也不装作它还在——
      // 一份没有指纹的结论照样可查：账本上 review.brief 那一行说得出它当时回答的是哪一份。
      // 不合格必须点名：一条结论要么放行，要么说清哪几条要重做。
      // 只说"不合格"而不点名，接到这条记录的人还得回来猜。
      // 第 3 版才并进来（打回不再是另一条命令），所以只查从这一版起写的行：
      // 账本只追加，历史行按它自己那一版的标准读，不回头补字段。
      // 第 52 版起结论从文件里交回来：跳过要写一句为什么，不要求逐条判定；
      // 不合格由 unmet 的条目推出要退回的那几条，不再另写 rework。
      // 更早的 fail 是单独写的 rework，按它那一版读。
      if (ev.verdict === "skip" && meaning >= MEANING.skipVerdict) need(ev, "why");
      if (ev.verdict === "fail" && meaning >= MEANING.namedFail) {
        need(ev, "why");
        if (meaning >= MEANING.skipVerdict) {
          const unmet = (Array.isArray(ev.results) ? ev.results : []).filter((one) => one?.verdict === "unmet");
          if (unmet.length === 0)
            throw new Error("review.log 的 fail 至少要有一条 unmet 的 results：要退回的条目由没达成的那些推出来");
        } else if (!Array.isArray(ev.rework) || ev.rework.length === 0) {
          throw new Error("review.log 的 fail 要点名要重做的条目（--rework T1,T2）");
        }
      }
      resultsShape(ev);
      gaveUpShape(ev);
      return;
  },
};
