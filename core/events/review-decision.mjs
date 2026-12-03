// events/review-decision: 判决与推翻都只读——判决第 51 版起不再收（§17.3），推翻第 22 版起就不再收。
import { need, MEANING, meaningOf, JUDGEMENT_RETIRED } from "./shape.mjs";
import { noway } from "../facts/errors.mjs";

// review.overturn 只读：推翻那一层撤了；判决第 51 版起也不再收（§17.3）。
export const KINDS = ["verdict.pass","review.overturn"];

export const VALIDATE = {
  "verdict.pass": (ev, meaning) => {
      if (meaningOf(ev) >= MEANING.judgementOut) noway(JUDGEMENT_RETIRED);
      need(ev, "segment");
      need(ev, "by");
      if (meaningOf(ev) < MEANING.judgement)
        throw new Error("verdict.pass 是含义第 23 版才有的事件：v 要写 " + MEANING.judgement);
      const asked = meaningOf(ev) >= MEANING.askedVia && ev.via === "ask";
      if (ev.via !== "panel" && !asked)
        throw new Error('判决要么在面板上按（via:"panel"），要么在对话里答过、由 agent 记下那句原话（via:"ask"）');
      if (asked) need(ev, "words");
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
