// events/legacy：只读。旧账本里还有这几种行，命令面已经不再产生它们。
//
// 判断「这一条还会不会产生」只看一处：这里的 KINDS，加上各域文件里「只读」那一行注释。
// 改这里的校验等于改历史怎么写——旧行是按它当时那一版读的。
import { need, MEANING, meaningOf } from "./shape.mjs";

export const KINDS = ["ask.raise","ask.resolve","ask.withdraw"];

export const VALIDATE = {
  "ask.raise": (ev, meaning) => {
      if (meaningOf(ev) >= MEANING.askRetired)
        throw new Error("ask.raise 已经不存在：待裁只是用户两次确认议题时的交流，不再是账本里的对象");
      need(ev, "id");
      need(ev, "text");
      need(ev, "reading");
      // 第 26 版起题不再收 --why：说不确定的那句话就在 reading 里，再多一处只会两边对不上。
      if (meaningOf(ev) < MEANING.askNoWhy) need(ev, "why");
      return;
  },
  "ask.resolve": (ev, meaning) => {
      if (meaningOf(ev) >= MEANING.askRetired)
        throw new Error("ask.resolve 已经不存在：待裁只是用户两次确认议题时的交流，不再是账本里的对象");
      need(ev, "id");
      need(ev, "decision");
      return;
  },
  "ask.withdraw": (ev, meaning) => {
      if (meaningOf(ev) >= MEANING.askRetired)
        throw new Error("ask.withdraw 已经不存在：待裁只是用户两次确认议题时的交流，不再是账本里的对象");
      need(ev, "id");
      need(ev, "why");
      return;
  },
};
