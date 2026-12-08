// board/gate/shared：六个闸共用的四件小事——重放、认期、递清单、拒人。
//
// 闸的正文在 board/gate/<动作>.mjs，一个文件一个动作；这里只有它们共同脚下的那几行。
import { currentSession } from "../../core/mechanisms/executors/session.mjs";
import { fold } from "../../core/fold.mjs";
import { readEvents } from "../../lib/store.mjs";
import { hintOf, noticeOf, planBrief, removeScratch, writeBrief } from "../../lib/brief.mjs";
import { record } from "../../lib/record.mjs";
import { rel } from "../../lib/store.mjs";

export const foldEvents = (root) => fold(readEvents(root));

export const sessionOf = (doc, id) =>
  id ? doc.sessions.find((one) => one.id === id) ?? null : currentSession(doc);

// 拒人：消息就是面板上那句话。路由那边一律把它当 400——这些句子都是"这一次不成立"，
// 没有一种是程序出错，所以不再留一个没人读的记号。
export const demand = (text) => {
  throw new Error(text);
};

// 出一份清单并把这一行记进账本：规划与写盘和命令行是同一个实现（lib/brief），
// 但**不经过命令行**——账本里 by/via 记的是「人在面板上按的」，这只有在面板进程自己写时才是事实。
export const startSheet = (root, build, made) => {
  const brief = rel(root, made.file);
  const guide = rel(root, made.guideFile);
  const written = record(root, (doc, at) => build(doc, at, brief, guide), { at: made.at });
  writeBrief(made, brief);
  return written;
};

// 这一期叫什么：第几期。它只是一个标题，从账本里数得出来。
export const periodOf = (doc, session) => "第 " + (doc.sessions.indexOf(session) + 1) + " 期";

// 同一个判断在锁里再问一次：applyGate 在事务外先判过一遍（为了把话交回去），但两个标签页
// 各按一次时，第二次进来看到的账本是"已经有一份在判"——那件事只有锁里的这份 doc 知道。
// 这不是第二份答案：同一个 gatesOf、同一份 doc，只是问得更晚。
export const recheck = (doc, gateOf, made) => {
  const gate = gateOf(doc);
  if (gate.open) return gate;
  // 关着就把它那句话交回去，同时把刚写下的那两份文件删掉：账本没记这一行，
  // 文件不该留在这一份档案的 accept/ 里。
  if (made) removeScratch(made);
  demand(gate.why);
};

export { hintOf, noticeOf, planBrief, removeScratch, rel };
