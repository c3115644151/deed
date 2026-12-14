// events/talk/turn: 人开口的那一轮——谁说的、说了什么、从哪条通道到的。
import { need, MEANING, WHO, meaningOf } from "../shape.mjs";

export const VALIDATE = {
  "turn": (ev, meaning) => {
    need(ev, "who");
    // 第 12 版起轮次只记人开口的那一轮。旧行里的 agent 轮照读：
    // 拿新规矩去核旧行，会把当时合法的历史全判成坏账（doctor 会逐行核）。
    if (meaning >= MEANING.userOnlyRounds && !WHO.includes(ev.who))
      throw new Error(`轮次只记你和用户之间的一轮：你自己的进展写进交付记录或结论，不记成轮次（原文入口只收钩子交来的人话）`);
    need(ev, "said");
    // 主人由客户端层给：它是发起这一期的那个会话的号，不是 agent 自己起的名字（D67）。
    if (ev.own !== undefined && typeof ev.own !== "string")
      throw new Error("turn 的 own 要写成一句话：客户端那一侧给它的会话号");
    // 空参数会被有些 shell 吞掉（PowerShell 5.1 会把 --did "" 变成裸开关），
    // 于是 did 落成 true，账本读起来像"这轮做过事"。类型也要查：这不是记轮的人
    // 说错了，是一行会被误读的事实。
    if (ev.did !== undefined && typeof ev.did !== "boolean" && typeof ev.did !== "string")
      throw new Error("turn 的 did 要写成一句话，或者 true/false");
    // 第 29 版起原文可以由宿主交来：通道（via）、谁交的（origin）、它的消息号（mid）。
    // mid 是重复交来的同一句的认据——没有它，钩子重启一次就会把同一句记两遍。
    if (meaning >= MEANING.turnOrigin) {
      if (ev.via !== undefined && typeof ev.via !== "string")
        throw new Error("turn 的 via 要写成一句话（例如 hook）");
      if (ev.origin !== undefined && typeof ev.origin !== "string")
        throw new Error("turn 的 origin 要写成一句话（例如 dsh）");
      if (ev.mid !== undefined && typeof ev.mid !== "string")
        throw new Error("turn 的 mid 要写成一句话：它是宿主给这条消息的号");
      if (ev.via === "hook" && typeof ev.mid !== "string")
        throw new Error("钩子交来的原文要带 mid：没有消息号，重复交来的一句没法认出来");
    }
    return;
  },
};
