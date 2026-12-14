// events/session/open: 开一份档案、把焦点指到它——一期从哪里开始，同时只有一份焦点。
import { need, MEANING, meaningOf } from "../shape.mjs";

export const VALIDATE = {
  // 开一份档案：编号由账本给（调用方从 nextSessionId 取），这里只核形状。
  "session.open": (ev, meaning) => {
    if (meaningOf(ev) < MEANING.archives)
      throw new Error("session.open 是含义第 " + MEANING.archives + " 版才有的事件：v 要写 " + MEANING.archives);
    need(ev, "id");
    if (!/^S\d{2,}$/u.test(String(ev.id))) throw new Error("档案编号要写成 S01、S02 这样的形状");
    if (ev.phase !== undefined) {
      if (meaningOf(ev) < MEANING.roadmap)
        throw new Error("session.open 带 phase 是含义第 " + MEANING.roadmap + " 版才有的事件：v 要写 " + MEANING.roadmap);
      if (!/^P\d{1,}$/u.test(String(ev.phase)))
        throw new Error("计划段编号要写成 P1、P2 这样的形状：编号是一层，分支写进 dependsOn 或标题");
    }
    return;
  },
  // 焦点：同时只有一份，写动作只落在它上面。
  "focus": (ev, meaning) => {
    if (meaningOf(ev) < MEANING.archives)
      throw new Error("focus 是含义第 " + MEANING.archives + " 版才有的事件：v 要写 " + MEANING.archives);
    need(ev, "id");
    return;
  },
};
