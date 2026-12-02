// events/topic: 议题的三种行——创建、确认成立、确认出口。
import { need, MEANING, meaningOf } from "./shape.mjs";

// 三个都只读：议题整层撤掉，四格（decision）代替它。旧账本照读。
export const KINDS = ["topic.create","topic.establish","topic.release"];

export const VALIDATE = {
  "topic.create": (ev, meaning) => {
      if (meaningOf(ev) < MEANING.discussionTopics)
        throw new Error("topic.create 是含义第 27 版才有的事件：v 要写 " + MEANING.discussionTopics);
      need(ev, "id");
      need(ev, "title");
      if (ev.points !== undefined && !Array.isArray(ev.points))
        throw new Error("topic.create 的 points 要是数组");
      // 「这条要等人点头」：成立与正文照样由 agent 写，出口才卡在人那一下。
      if (ev.hold !== undefined && typeof ev.hold !== "boolean")
        throw new Error("topic.create 的 hold 要是 true 或 false");
      return;
  },
  "topic.establish": (ev, meaning) => {
      if (meaningOf(ev) < MEANING.discussionTopics)
        throw new Error("topic.establish 是含义第 27 版才有的事件：v 要写 " + MEANING.discussionTopics);
      need(ev, "id");
      need(ev, "body");
      need(ev, "by");
      // 成立可以由 agent 自己走（议题是讨论的容器，不是人的闸）；面板按的写 panel，命令写的写 cmd。
      // 第 41 版之前的行只有 panel。
      const vias = meaningOf(ev) >= MEANING.topicSelfServe ? ["panel", "cmd"] : ["panel"];
      if (!vias.includes(ev.via)) throw new Error("议题成立的 via 只认 " + vias.join(" 或 ") + "：" + String(ev.via));
      if (ev.points !== undefined && !Array.isArray(ev.points))
        throw new Error("topic.establish 的 points 要是数组");
      return;
  },
  "topic.release": (ev, meaning) => {
      if (meaningOf(ev) < MEANING.discussionTopics)
        throw new Error("topic.release 是含义第 27 版才有的事件：v 要写 " + MEANING.discussionTopics);
      need(ev, "id");
      need(ev, "by");
      // 出口同理；标了「等你确认」的议题由命令面自己停手（policy 在闸上说不等）。
      const vias = meaningOf(ev) >= MEANING.topicSelfServe ? ["panel", "cmd"] : ["panel"];
      if (!vias.includes(ev.via)) throw new Error("议题出口的 via 只认 " + vias.join(" 或 ") + "：" + String(ev.via));
      return;
  },
};
