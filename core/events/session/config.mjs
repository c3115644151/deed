// events/session/config: 一条设置从什么改成什么、为什么改——设置不是第二份事实，它也是账本里的行。
import { need } from "../shape.mjs";

export const VALIDATE = {
  "config.change": (ev, meaning) => {
    need(ev, "key");
    if (ev.to === undefined) throw new Error("事件 config.change 缺少 to");
    need(ev, "why");
    return;
  },
};
