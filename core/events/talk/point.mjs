// events/talk/point: 从原文里挑出来的要点——只读，要点那一层撤了，命令面不再产生。
import { need, MEANING, meaningOf } from "../shape.mjs";

export const VALIDATE = {
  "point.add": (ev, meaning) => {
    if (meaningOf(ev) < MEANING.discussionTopics)
      throw new Error("point.add 是含义第 27 版才有的事件：v 要写 " + MEANING.discussionTopics);
    need(ev, "id");
    need(ev, "text");
    if (ev.by !== undefined)
      throw new Error("要点不记名字：它是从这一轮里留下的判断，不是谁交的活");
    return;
  },
};
