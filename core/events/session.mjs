// events/session: 一期怎么开、怎么结束；项目声明与审查设置的改动也在这里。
import { need, MEANING, meaningOf } from "./shape.mjs";

// shelve 与 goal.set 只读：`deed sign --shelve` 与 `deed goal` 都撤了，目的改写在清单第一行。
export const KINDS = ["config.change","sign","shelve","goal.set"];

export const VALIDATE = {
  "config.change": (ev, meaning) => {
      need(ev, "key");
      if (ev.to === undefined) throw new Error("事件 config.change 缺少 to");
      need(ev, "why");
      return;
  },
  "sign": (ev, meaning) => {
      const forced = meaningOf(ev) >= MEANING.forcedSign && ev.forced === true;
      if (meaningOf(ev) >= MEANING.gates || forced) {
        need(ev, "by");
        // 强制签收是用户自己的决定（D9）：它也从命令行走，所以记 via 说明不是面板上按的。
        const asked = meaningOf(ev) >= MEANING.askedVia && ev.via === "ask";
        const allowed = (forced ? ["panel", "cmd"] : ["panel"]).concat(asked ? ["ask"] : []);
        if (!allowed.includes(ev.via)) throw new Error('sign 只在面板上按：via 要写 "panel"' + (forced ? '（强制签收也可以走命令行：via 写 "cmd"）' : ""));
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
