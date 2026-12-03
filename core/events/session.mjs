// events/session: 一期怎么开、怎么结束；项目声明与审查设置的改动也在这里。
import { need, MEANING, meaningOf } from "./shape.mjs";

// shelve 只读（`deed sign --shelve` 撤了）。goal.set 有两个入口——`deed goal` 与清单第一行——写的是同一条事实，读的地方只有一处。
export const KINDS = ["config.change","sign","shelve","goal.set","session.name"];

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
  // 名字是给检索用的：太长就不是名字了，是又一句目的。
  "session.name": (ev, meaning) => {
      if (meaningOf(ev) < MEANING.sessionName)
        throw new Error("session.name 是含义第 " + MEANING.sessionName + " 版才有的事件：v 要写 " + MEANING.sessionName);
      need(ev, "text");
      need(ev, "by");
      const text = String(ev.text).trim();
      if (text === "") throw new Error("名字不能是空的");
      if (text.length > 40) throw new Error("名字要短：四十字以内——长过这个，它就是另一句目的，不是名字");
      return;
  },
  "goal.set": (ev, meaning) => {
      need(ev, "text");
      need(ev, "by");
      return;
  },
};
