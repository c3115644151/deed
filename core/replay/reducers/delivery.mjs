// work 域（二）：交付与撤回。一条活从「没做」变成「做了」，以及延后、放弃这两种收尾。
// 记账与挪动在 work.mjs。
// 纯重放：doc 与 ev 进，改 doc；不读盘、不看时钟。
import { roster } from "../../facts/session-state.mjs";

import { markDone, park, touch } from "../../facts/task-state.mjs";


import { noway } from "../../facts/errors.mjs";

import { sessionOf } from "../../facts/session-of.mjs";

import { editable } from "../../facts/segment.mjs";
import { UNDO_HANDLERS } from "./undo.mjs";


import { taskOf, rederive } from "../../facts/task.mjs";
import { outOfScope } from "../../facts/claim.mjs";



export const HANDLERS = {
  // 撤回是反方向的那条路，住在 undo.mjs。
  "task.done": (doc, ev) => {        const session = sessionOf(doc, ev);
        const task = taskOf(session, ev.id);
        editable(session, task);
        // 冻结不在这里拦：账本里的行是已经发生的事实，重放不因为「这一段后来送了审」
        // 就把它判成坏账——读的一侧只读，拦在写的一侧（core/policy/gate/frozen.mjs 的 frozenRefusal）。
        touch(task, ev.at);
        if (task.status !== "todo" && task.status !== "done")
          noway(`条目 ${task.id} 不在未做状态：${task.status}`, "not-now");
        // 领了才能交，交的人必须就是领的人；路径也要落在领取时写下的范围里。
        // 旧账本没有 claim 行，按当时的样子读——那一版由作者自己交，没有第二个人。
        if (task.claim) {
          if (!ev.owner || String(ev.owner) !== task.claim.worker)
            noway(
              `条目 ${task.id} 由 ${task.claim.worker} 领走：交付要由他来做——deed deliver ${task.id} --worker ${task.claim.worker} --claim "跑了什么、结果几比几"（submit 读整份清单，带不了 worker 身份）`,
            );
          const outside = outOfScope(task, ev.changed ?? []);
          if (outside)
            noway(`条目 ${task.id} 的交付碰了 ${outside}，不在 ${task.claim.worker} 领取的范围（${task.claim.paths.join("、")}）里`);
          task.owner = task.claim.worker;
          task.claim = null;
        } else if (ev.owner !== undefined) task.owner = String(ev.owner);
        markDone(task, ev.at);
        // A delivery pins the content of every file it says it produced. Old
        // 老账本里的单文件交付记的是 digest + digestPath；新行记一串路径。
        // Both shapes read the same way from here on: one entry per file.
        const files =
          ev.files !== undefined
            ? ev.files.map((one) => ({ path: one.path }))
            : ev.digestPath
              ? [{ path: ev.digestPath }]
              : [];
        task.evidence.push({
          claim: ev.evidence,
          by: ev.by,
          at: ev.at,
    
          path: files[0]?.path ?? null,
          files,
          changed: ev.changed ?? [],
          // 字节与内容指纹不再进交付（审查不判字节）：旧账本里带着它们的行照读，只是不再落成字段。
          // 交付时跑的那条命令与它报的条数：清单上的数从这一格读，不从文本读。
          run: ev.run ?? null,
          expects: ev.expects ?? [],
          // 标准里指着文件的那几句（看：<路径> 里写着「…」）：交付那一刻真的打开核过，记下来。
          checked: ev.checked ?? [],
          // 这条开工之前就已经脏的那些文件：仍在 changed 里，但读的人要知道哪几行不是这条写的。
          preDirty: ev.preDirty ?? [],
          // 这条交付的终点检查点：与条目开工那一个之间，就是它真正动过的范围。
          ck: ev.ck
            ? { sha: ev.ck.sha, paths: ev.ck.paths ?? [], adds: ev.ck.adds ?? null, dels: ev.ck.dels ?? null }
            : null,
          // 一批 submit 落了好几条交付时，工作区只量了一次差：改动的归属是整批，
          // 不是其中某一条。账本把这件事写下来，读的人就不会以为每条各记了各的。
          batch: ev.batch
            ? typeof ev.batch === "string"
              ? { at: ev.batch, size: null }
              : { at: ev.batch.at ?? null, size: ev.batch.size ?? null }
            : null,
        });
        // What the delivery actually moved in the workspace, computed before the
        // event landed. The review threshold reads this, not the task's own story
        // about which paths it touched.
        // 每个路径多大，是交付那一刻称的；规则拿它判"这次改动小到不用审"。
        rederive(task);
        return;
  },
  ...UNDO_HANDLERS,
  "task.defer": (doc, ev) => {        const session = sessionOf(doc, ev);
        const task = taskOf(session, ev.id);
        editable(session, task);
        // 延后与放弃是记录层面的决定，换不掉审查者手上的字节：冻结不禁它们。
        // 领了却决定不做：领取与范围一起作废，下一个 worker 可以重新领。
        if (task.claim) {
          task.claim = null;
          task.owner = null;
        }
        park(task, ev.k === "task.defer" ? "deferred" : "dropped", ev.why, ev.at);
        return;
  },
  "task.drop": (doc, ev) => {        const session = sessionOf(doc, ev);
        const task = taskOf(session, ev.id);
        editable(session, task);
        // 延后与放弃是记录层面的决定，换不掉审查者手上的字节：冻结不禁它们。
        // 领了却决定不做：领取与范围一起作废，下一个 worker 可以重新领。
        if (task.claim) {
          task.claim = null;
          task.owner = null;
        }
        park(task, ev.k === "task.defer" ? "deferred" : "dropped", ev.why, ev.at);
        return;
  },
};
