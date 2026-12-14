// events/session/name: 一期叫什么（给检索用），以及它那一句能被判成过去了的目标。
import { need, MEANING, meaningOf } from "../shape.mjs";

export const VALIDATE = {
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
