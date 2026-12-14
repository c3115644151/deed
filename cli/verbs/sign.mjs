import { parse, guard, load } from "../session.mjs";
import byAgent from "./sign/by-agent.mjs";
import forced from "./sign/forced.mjs";
import deny from "./sign/deny.mjs";
import shelve from "./sign/shelve.mjs";

// 签收是人的决定，所以正常只有一个入口：人在面板上按，账本记 via:"panel"。
// 命令行不提供「替人签」的便捷路径——agent 读到的任何一句话都不是当事人的签收。
//
// 唯一的例外由当事人开口：他明确要求 agent 代签时，agent 可以记一条 via:"cmd"、forced:true 的签收，
// 带上当事人的原话。这条路径执行前要先提醒一次（--yes 才真的记账），因为 agent 很容易
// 在没有明确指令时同时把这一期收掉。
//
// 第二条例外由工作区自己定：deed settings sign agent 说的是「这个工作区的签收由 agent 走命令面」。
// 它仍然要先过一次签收闸——该结的没结，闸的话原样交回去；闸开着才记，账本写
// by:"agent"、via:"cmd"、forced:false，读账本的人分得出这不是人按的那一下。
//
// 另一件是「把这一期搁下」：不签收，也不再往里加活，理由写在账本上。
//
// 一个动作一个模块（cli/verbs/sign/*.mjs）：这个文件只做分派——工作区设的 agent 签收（by-agent）、
// 当事人开口的强制签收（forced）、搁下（shelve）、都不是时的拒绝（deny）。四支落的是同一批事件，
// 「标题取哪一句」与「归档开着要不要跟着续一期」各只有一处（title.mjs、next.mjs）。
export default function sign(argv) {
  const { flags } = parse(argv, "sign");
  guard(() => {
    const decided = load().doc.config?.sign === "agent";
    if (decided && !flags.force && !flags.shelve && flags.words) return byAgent({ flags });
    if (flags.force && !flags.shelve) return forced({ flags });
    if (!flags.shelve) return deny();
    return shelve({ flags });
  });
}
