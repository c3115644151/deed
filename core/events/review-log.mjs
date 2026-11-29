// events/review-log: 结论这一行本身——看的是哪一段、谁判的、判成什么、对着哪份清单。
// 逐条判定与放弃理由见 review-results；清单与撤回见 review-brief。
import { need, MEANING, meaningOf } from "./shape.mjs";
import { resultsShape, gaveUpShape } from "./review-results.mjs";

export const KINDS = ["review.log"];

export const VALIDATE = {
  "review.log": (ev, meaning) => {
      if (ev.scope === "session" && meaningOf(ev) >= MEANING.noWholeReview && meaningOf(ev) < MEANING.periodReview)
        throw new Error("审查结论落在段上：那一版里整期上没有第二份结论（签收只看各段的结论与条件）");
      if (ev.scope !== "session") need(ev, "segment");
      need(ev, "by");
      need(ev, "verdict");
      if (!["pass", "fail"].includes(ev.verdict))
        throw new Error(`审查结论只能是 pass 或 fail：${ev.verdict}`);
      need(ev, "brief");
      // 清单在账本外面，判决只对着「发出去的那一份」成立（review.brief 记了它的路径与 sha256）。
      // 结论行不再自带指纹：指纹那套已经删掉（DESIGN 133），这里也不装作它还在——
      // 一份没有指纹的结论照样可查：账本上 review.brief 那一行说得出它当时回答的是哪一份。
      // 不合格必须点名：一条结论要么放行，要么说清哪几条要重做。
      // 只说"不合格"而不点名，接到这条记录的人还得回来猜。
      // 第 3 版才并进来（打回不再是另一条命令），所以只查从这一版起写的行：
      // 账本只追加，历史行按它自己那一版的标准读，不回头补字段。
      if (ev.verdict === "fail" && meaning >= MEANING.namedFail) {
        need(ev, "why");
        if (!Array.isArray(ev.rework) || ev.rework.length === 0)
          throw new Error("review.log 的 fail 要点名要重做的条目（--rework T1,T2）");
      }
      resultsShape(ev);
      gaveUpShape(ev);
      return;
  },
};
