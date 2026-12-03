// events/segment: 段的排与开；judge.* 那两种结局只为旧账本留着——第 51 版起写者被拒（§17.3）。
import { need, MEANING, meaningOf, JUDGEMENT_RETIRED } from "./shape.mjs";
import { noway } from "../facts/errors.mjs";

export const KINDS = ["segment.plan","segment.seal","judge.pass","judge.rework"];

export const VALIDATE = {
  "segment.plan": (ev, meaning) => {
      need(ev, "segment");
      if (!/^S\d+\.\d+$/u.test(String(ev.segment))) throw new Error("segment.plan 的段号要写成 S01.1：" + ev.segment);
      if (meaningOf(ev) < MEANING.segmentsPlanned)
        throw new Error("segment.plan 是含义第 24 版才有的事件：v 要写 " + MEANING.segmentsPlanned);
      return;
  },
  "segment.seal": (ev, meaning) => {
      if (meaningOf(ev) >= MEANING.judgementOut) noway(JUDGEMENT_RETIRED);
      need(ev, "segment");
      need(ev, "why");
      need(ev, "by");
      return;
  },
  "judge.pass": (ev, meaning) => {
      if (meaningOf(ev) >= MEANING.judgementOut) noway(JUDGEMENT_RETIRED);
      need(ev, "segment");
      need(ev, "by");
      return;
  },
  "judge.rework": (ev, meaning) => {
      if (meaningOf(ev) >= MEANING.judgementOut) noway(JUDGEMENT_RETIRED);
      need(ev, "segment");
      need(ev, "why");
      // Tearing up a verdict is a decision about someone else's work: it needs
      // the same signature as handing one out, or the record shows who judged
      // and never who overruled.
      need(ev, "by");
      return;
  },
};
