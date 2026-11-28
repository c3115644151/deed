// events/review-results: 一份结论按条落下的判定——每条标准一判、重做要点的放弃理由。
// 从 review-log 里分出来：这两段各答一个问题，判定表与结论行本身不一样。

export const resultsShape = (ev) => {
      // 按条落下（第 19 版起）：一条标准一个判定；pass 只在每条都有判定时才说得通，
      // 缺了哪条由重放拒，免得"通过了"这句话盖着一张没人看过的条目。
      if (ev.results !== undefined) {
        if (!Array.isArray(ev.results)) throw new Error("review.log 的 results 要是 [{ id, verdict, note }] 数组");
        const seen = new Set();
        for (const one of ev.results) {
          if (!one || typeof one.id !== "string" || !one.id.trim()) throw new Error("review.log 的 results 每一条都要写清是哪一条（id）");
          if (!["met", "unmet", "unknown"].includes(one.verdict))
            throw new Error(`review.log 的 results 判定只能是 met／unmet／unknown：${one.verdict}`);
          if (seen.has(one.id)) throw new Error(`review.log 的 results 里 ${one.id} 出现了两次：一条标准只有一个判定`);
          seen.add(one.id);
          if (one.files !== undefined && !Array.isArray(one.files))
            throw new Error("review.log 的 results 里 files 要是数组");
        }
      }
};

export const gaveUpShape = (ev) => {
      // 被点名之后改主意不做的条目，放行时要把这件事与理由一起记下来：它是这条
      // 结论为什么会过的一部分，只印在当场终端里，读账本的人就看不到。
      if (ev.gaveUp !== undefined) {
        if (!Array.isArray(ev.gaveUp)) throw new Error("review.log 的 gaveUp 要是 [{ id, why }] 数组");
        for (const one of ev.gaveUp)
          if (!one || typeof one.id !== "string" || !one.id.trim())
            throw new Error("review.log 的 gaveUp 每一条都要写清是哪一条（id）");
      }
};
