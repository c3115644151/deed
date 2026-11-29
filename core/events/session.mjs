// events/session: 一期怎么开、怎么结束；项目声明与审查设置的改动也在这里。
import { need, MEANING, WHO, contextShape, meaningOf } from "./shape.mjs";

export const KINDS = ["config.change","sign","shelve","goal.set"];

export const VALIDATE = {
  "config.change": (ev, meaning) => {
      need(ev, "key");
      if (ev.to === undefined) throw new Error("事件 config.change 缺少 to");
      need(ev, "why");
      return;
  },
  "sign": (ev, meaning) => {
      if (meaningOf(ev) >= MEANING.gates) {
        need(ev, "by");
        if (ev.via !== "panel") throw new Error('sign 只在面板上按：via 要写 "panel"');
      }
      need(ev, "words");
      need(ev, "title");
      return;
  },
  "shelve": (ev, meaning) => {
      need(ev, "why");
      return;
  },
  "goal.set": (ev, meaning) => {
      need(ev, "text");
      need(ev, "by");
      return;
  },
};
