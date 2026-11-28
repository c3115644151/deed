import { read } from "../command.mjs";
import { printState } from "../session.mjs";

// 只读动词也过开关表：带了不认的开关要说出口，不能照常把状态印一遍。
// read 只重放、不给 transact：状态没有机会改账本；印什么由 printState 一处决定。
export default read("state", ({ doc, events }) => printState(doc, events));
