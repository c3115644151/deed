// events/review-decision: 用户按下的判决——放行一段；以及第 22 版起不再收的推翻。
import { need, MEANING, meaningOf } from "./shape.mjs";

export const KINDS = ["verdict.pass","review.overturn"];

export const VALIDATE = {
  "verdict.pass": (ev, meaning) => {
      need(ev, "segment");
      need(ev, "by");
      if (meaningOf(ev) < MEANING.judgement)
        throw new Error("verdict.pass 是含义第 23 版才有的事件：v 要写 " + MEANING.judgement);
      if (ev.via !== "panel") throw new Error('判决只在面板上按：via 要写 "panel"');
      return;
  },
  "review.overturn": (ev, meaning) => {
      need(ev, "review");
      need(ev, "why");
      need(ev, "by");
      // 第 22 版起这个动作不收了：推翻一条结论不是人要做的事。旧行照读（见 fold）。
      if (meaningOf(ev) >= MEANING.noOverturn)
        throw new Error("推翻一条结论已经不收（含义第 22 版）：账本不往回改，要改结论就开新一期把要补的记进去");
      return;
  },
};
