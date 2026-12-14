// events/talk/reply: 我这一侧说的那句原话——它不参与规则，只让「当时各自说了什么」在账本上成对。
import { need } from "../shape.mjs";

export const VALIDATE = {
  "reply": (ev, meaning) => {
    need(ev, "text");
    if (typeof ev.text !== "string" || ev.text.trim() === "")
      throw new Error("reply 的 text 要写成一句话：空的那一句不是话");
    if (ev.via !== undefined && typeof ev.via !== "string") throw new Error("reply 的 via 要写成一句话（例如 hook）");
    if (ev.via === "hook" && typeof ev.mid !== "string")
      throw new Error("钩子交来的回复要带 mid：没有消息号，重复交来的一句没法认出来");
    return;
  },
};
