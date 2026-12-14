// events/session/sign: 这一期怎么收场——签收（谁、从哪按的）与搁下（为什么不做）。
import { need, MEANING, meaningOf } from "../shape.mjs";

export const VALIDATE = {
  "sign": (ev, meaning) => {
    const forced = meaningOf(ev) >= MEANING.forcedSign && ev.forced === true;
    if (meaningOf(ev) >= MEANING.gates || forced) {
      need(ev, "by");
      // 强制签收是用户自己的决定（D9）：它也从命令行走，所以记 via 说明不是面板上按的。
      const asked = meaningOf(ev) >= MEANING.askedVia && ev.via === "ask";
      // 第 58 版起，工作区把签收交给命令面时（deed settings sign agent），行的 by 是 agent、
      // forced 是 false。它不是强制签收：闸开着才写得下来，by 也写明是 agent 记的。
      const declared = meaningOf(ev) >= MEANING.agentSign && ev.by === "agent" && ev.forced !== true;
      const allowed = (forced ? ["panel", "cmd"] : ["panel"]).concat(asked ? ["ask"] : []).concat(declared ? ["cmd"] : []);
      if (!allowed.includes(ev.via)) throw new Error('sign 只在面板上按：via 要写 "panel"' + (forced ? '（强制签收也可以走命令行：via 写 "cmd"）' : ""));
    }
    // 原话是可选的注脚：签收记的是「谁、什么时候」。从前这里用 need()，空串被当成缺字段，
    // 于是「不写字」在面板上根本签不了——闸开着，按下去只回一句「事件 sign 缺少 words」。
    if (typeof ev.words !== "string")
      throw new Error("事件 sign 的 words 要写成一串字：没有原话也写 \"\"，字段要在（签收记的是谁、什么时候）");
    need(ev, "title");
    return;
  },
  "shelve": (ev, meaning) => {
    need(ev, "why");
    return;
  },
};
