// events/decide: 讨论的四格——一条事件，target 说落进哪一格。
//
//   main      主线（一句话，可改写；每次改写留痕）
//   decided   已定（必须带凭什么与反例）
//   open      未定（必须带卡在哪）
//   rejected  已否（必须带什么条件下可以重新提）
//   overturn  推翻一条已定（带为什么）
//   close     结掉一条未定（把它从「未定」挪走）
import { need, MEANING, meaningOf } from "./shape.mjs";

// 四格退场之后，这条事件只剩"读旧行"这一种用处：凡是按这一版或更新的含义写的行，
// 记账之前就拒——包括命令行、面板与任何别的写者，它们走的是同一个校验。
export const DECIDE_RETIRED = "四格退场了：讨论的产物是速记与可选计划文档（docs/DESIGN.md）";

export const KINDS = ["decision"];

const TARGETS = ["main", "decided", "open", "rejected", "overturn", "close"];

export const VALIDATE = {
  decision: (ev) => {
    if (meaningOf(ev) >= MEANING.decideRetired) throw new Error(DECIDE_RETIRED);
    if (meaningOf(ev) < MEANING.decideTable)
      throw new Error("decision 是含义第 " + MEANING.decideTable + " 版才有的事件：v 要写 " + MEANING.decideTable);
    need(ev, "target");
    if (!TARGETS.includes(ev.target))
      throw new Error("decision 的 target 只认 " + TARGETS.join(" / ") + "：" + String(ev.target));
    need(ev, "by");
    // 已否与已定都要留下「为什么」——四格里最容易被写空的两格，也正是最贵的两格。
    if (ev.target === "decided") {
      need(ev, "text");
      if (!String(ev.why ?? "").trim()) throw new Error("已定要说清凭什么：why 不能空");
      if (!String(ev.counter ?? "").trim()) throw new Error("已定要说清反例：counter 不能空（想不出反例就写「还没想到」）");
      return;
    }
    if (ev.target === "rejected") {
      need(ev, "text");
      if (!String(ev.why ?? "").trim()) throw new Error("已否要说清为什么否：why 不能空");
      if (!String(ev.revive ?? "").trim()) throw new Error("已否要说清什么条件下可以重新提：revive 不能空");
      return;
    }
    if (ev.target === "open") {
      need(ev, "text");
      if (!String(ev.stuck ?? "").trim()) throw new Error("未定要说清卡在哪：stuck 不能空");
      return;
    }
    if (ev.target === "main") {
      need(ev, "text");
      return;
    }
    if (ev.target === "overturn" || ev.target === "close") {
      need(ev, "id");
      if (ev.target === "overturn" && !String(ev.why ?? "").trim())
        throw new Error("推翻一条已定要说清为什么：why 不能空");
    }
  },
};
