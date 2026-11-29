import { fold } from "../../core/fold.mjs";
import { readEvents } from "../../lib/store.mjs";
import { record, recordMany } from "../../lib/record.mjs";
import { Refusal } from "../../core/facts/errors.mjs";
import { ROOT, stamp } from "./base.mjs";
import { fail } from "./report.mjs";

// cli/session/write.mjs：记账这条路。
//
// 它现在只做三件事：拿锁（lib/record 做）、把 build 的结果交给闸、把闸的话说给用户。
// 判断不在这里——门在 core/policy/gate/write，面板与命令行过同一扇。
const say = (error) => {
  if (error instanceof Refusal) fail(error.message, error.code);
  throw error;
};

export const load = () => {
  const events = readEvents(ROOT);
  return { events, doc: fold(events) };
};

// 一条：先重放、再过闸、再落盘；被拒的动作一个字也不进账本。
export function transact(flags, build, commit, mayBind = false) {
  let written;
  try {
    written = record(ROOT, (doc) => build(doc, flags), { at: stamp(), mayBind });
  } catch (error) {
    say(error);
  }
  // commit 只在这一行已经落盘之后跑：派生状态（工作区快照）不为一条被拒的事件挪动。
  if (commit) commit(written.ev);
  return { doc: written.doc, ev: written.ev };
}

// 一批：整批先在内存里重放到最后一行，通过了才一次性写。
export function transactMany(flags, buildAll, commit) {
  let written;
  try {
    written = recordMany(ROOT, (doc, at) => {
      const specs = buildAll(doc, flags);
      if (specs.length === 0) fail("清单里没有要落的改动：改了哪一条再来一次");
      // 一批里的交付共用一次工作区差：进来的 batch: true 在这里换成这一批的时刻与条数。
      const marked = specs.filter((one) => one.batch === true);
      if (marked.length > 0) {
        const batch = { at, size: marked.length };
        for (const one of marked) one.batch = batch;
      }
      return specs;
    }, { at: stamp() });
  } catch (error) {
    say(error);
  }
  if (commit) commit(written.evs, written.doc);
  return { doc: written.doc, evs: written.evs };
}
