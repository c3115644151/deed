import { read } from "../command.mjs";
import { printState, showState } from "../session.mjs";

// 只读动词也过开关表：带了不认的开关要说出口，不能照常把状态印一遍。
// read 只重放、不给 transact：状态没有机会改账本；印什么由 printState 一处决定。
//
// --json 是给宿主钩子用的那一面：钩子按阶段决定要不要提醒，它不该去解人类文案
// （改一句排版就会静悄悄改掉它的判断）。形状由 showState 一处给。
export default read("state", ({ doc, events, flags }) => {
  if (flags.json) {
    console.log(JSON.stringify(showState(doc), null, 2));
    return;
  }
  printState(doc, events);
});
