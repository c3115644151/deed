// The command surface. Every verb appends an event; none of them edit state
// directly, because there is no state to edit -- only a ledger to extend.
//
// The order inside a verb is the contract: fold it first, write it second. An
// action that would make the ledger unreadable is refused before it lands, so a
// single slip (done twice, judging a sealed segment) cannot brick the workspace.
// Every verb that reads then writes holds the lock while it does both.





import { fold } from "../core/fold.mjs";



import { refused } from "./trace.mjs";


















export { ROOT, sameJson, stamp } from "./session/base.mjs";
export { Refused } from "./session/base.mjs";



export { parse } from "./session/parse.mjs";
export { fail, guard } from "./session/report.mjs";
export { reject } from "./session/base.mjs";

// 接过的目录：审查设置落过盘（.deed/config.json）。只看这一个文件，不猜。
export { load, transact, transactMany } from "./session/write.mjs";

export { session, targetSession, nextId, period, undoesOf, split, list, show, commandSurface } from "./session/look.mjs";

export { printState, optionalBlock } from "./session/state.mjs";


