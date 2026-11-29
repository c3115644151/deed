// cli/submit/echo.mjs：一条事件落完之后该印的那一句话。
// 记账与核对在 verbs/submit.mjs；这里只把「刚发生了什么」说出来，一句话一条。
import { reproducible } from "../../core/policy/task.mjs";

export const echoEach = (evs, after) => {
    for (const ev of evs) {
      if (ev.k === "goal.set") console.log("目的 · " + ev.s + " · " + ev.text);
      // 新条目落到哪一段由账本说得算，不是清单里写着哪一节算哪一段：说出来，别让人
      // 到下一次 deed plan 才发现它换了一节。
      if (ev.k === "task.add")
        console.log(
          "写进清单 · " + ev.id + " · " + (after.tasks.find((t) => t.id === ev.id)?.segment ?? "") + " · " + ev.title,
        );
      if (ev.k === "task.context") console.log("补依据 · " + ev.id);
      if (ev.k === "task.title") console.log("改标题 · " + ev.id + " · " + ev.title);
      if (ev.k === "task.criteria") console.log("改正标准 · " + ev.id + " · " + ev.why);
      // 交付那一刻就说出它能不能被复核：等下一位审查者来挑，代价是一整轮（中位 16–30 分钟）。
      // 不拒、只印——"能不能核"是这件东西的性质，不是这一条合不合规。
      if (ev.k === "task.done")
        console.log(
          "交付 · " + ev.id + " · " + ev.evidence + (reproducible(ev) ? " · 可复核" : " · 只是说法"),
        );
      if (ev.k === "task.undo") {
        const walked = after.tasks.find((t) => t.id === ev.id)?.revived?.some((one) => one.at === ev.at);
        console.log((walked ? "撤回放弃 · " : "撤回 · ") + ev.id + " · " + ev.why);
      }
      if (ev.k === "task.defer") console.log("延后 · " + ev.id + " · " + ev.why);
      if (ev.k === "task.drop") console.log("放弃 · " + ev.id + " · " + ev.why);
      if (ev.k === "task.carry")
        console.log("改到下一段 · " + ev.id + " · " + (after.tasks.find((t) => t.id === ev.id)?.segment ?? ""));
    }
};
