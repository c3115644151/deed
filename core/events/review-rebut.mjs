// events/review-rebut: 执行者对着一条判定说清「为什么我是这样做的」。
// 它不改那条判定——判定是别人给的结论，解释是作者的回答；两样都在账本上，读的人看得见分歧。
import { need, MEANING, meaningOf } from "./shape.mjs";

export const KINDS = ["review.rebut"];

export const VALIDATE = {
  "review.rebut": (ev, meaning) => {
      if (meaningOf(ev) < MEANING.rebut)
        throw new Error("review.rebut 是含义第 47 版才有的事件：v 要写 " + MEANING.rebut);
      need(ev, "segment");
      need(ev, "on");
      need(ev, "rebut");
      need(ev, "why");
      need(ev, "by");
      return;
  },
};
