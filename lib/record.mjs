// 一条要落进账本的行：先重放、再校验、最后追加一件事，写成一处。
// 命令面与面板都从这条路走——两条路各写一份，就会有一天只校验一边。
// 闸也在这里：能不能写由 core/policy/gate/write 回答，两个入口共用同一个答案。
import { EVENT_VERSION, validateEvent } from "../core/events/index.mjs";
import { fold } from "../core/fold.mjs";
import { bindable, writable } from "../core/policy/gate/write.mjs";
import fs from "node:fs";
import path from "node:path";
import { DEED_DIR, append, appendMany, readEvents, withLock } from "./store.mjs";
import { currentVersion } from "./version.mjs";

// build(doc, at) 给出这一行的内容。返回写完之后重放出来的文档与这一行本身。
// mayBind：只有 init 该带——它是唯一允许在没接过的目录里落基线的东西。
export function record(root, build, { at = null, mayBind = false } = {}) {
  bindable(fs.existsSync(path.join(root, DEED_DIR)), { mayBind });
  return withLock(root, () => {
    const events = readEvents(root);
    const doc = fold(events);
    const stamp = at ?? new Date().toISOString();
    const stamped = validateEvent({ ...build(doc, stamp), v: EVENT_VERSION }, stamp);
    // w 记的是写这一行的程序版本，不是事件含义的版本（那是 v）。
    stamped.w = currentVersion() || undefined;
    writable(doc, [stamped], { mayBind });
    const after = fold([...events, stamped]);
    append(root, stamped);
    return { doc: after, ev: stamped };
  });
}

// 一批要一起落的行：任何一行被拒，磁盘上一个字都不动。
// 整批先在内存里重放到最后一行，通过了才一次性写——半批写入账本会让清单和账本对不上。
export function recordMany(root, buildAll, { at = null, mayBind = false } = {}) {
  bindable(fs.existsSync(path.join(root, DEED_DIR)), { mayBind });
  return withLock(root, () => {
    const events = readEvents(root);
    const doc = fold(events);
    const stamp = at ?? new Date().toISOString();
    const specs = buildAll(doc, stamp);
    const stamped = specs.map((spec) => {
      const one = validateEvent({ ...spec, v: EVENT_VERSION }, stamp);
      one.w = currentVersion() || undefined;
      return one;
    });
    writable(doc, stamped, { mayBind });
    const after = fold([...events, ...stamped]);
    appendMany(root, stamped);
    return { doc: after, evs: stamped };
  });
}
