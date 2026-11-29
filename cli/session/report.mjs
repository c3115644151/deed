import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { digest } from "../../core/digest.mjs";
import { fold } from "../../core/fold.mjs";
import { onTheSheet } from "../../core/facts/sheet.mjs";
import { findStaleTasks } from "../../core/stale.mjs";
import { refused } from "../trace.mjs";
import { EVENT_VERSION, UnknownKindError, validateEvent } from "../../core/events/index.mjs";
import { currentVersion, unknownKindNotice } from "../../lib/version.mjs";
import { projectState } from "../../core/checks.mjs";
import { treeOf } from "../../lib/tree.mjs";
import { countIn, tasksIn } from "../../core/policy/task.mjs";
import { currentSession, goalOf, pressure, reading, sessionById } from "../../core/policy/session.mjs";
import { debt } from "../../core/policy/sign/debt.mjs";
import { signBlockers } from "../../core/policy/sign/blockers.mjs";
import { nextAction } from "../../core/policy/step.mjs";
import { openSegment } from "../../core/policy/segment.mjs";
import { reviewOf } from "../../core/policy/review/verdict.mjs";
import { configDrift } from "../../core/policy/review/drift.mjs";
import { reviewState } from "../../core/policy/review/state.mjs";
import { userTurns } from "../../core/facts/turns.mjs";
import { append, appendMany, paths, readConfigFile, readEvents, withLock } from "../../lib/store.mjs";
import { SPEC, closest } from "../spec.mjs";
import { stamp0 } from "../../lib/format.mjs";
import { Refusal } from "../../core/facts/errors.mjs";
import { Refused, reject } from "./base.mjs";

// cli/session/report.mjs：命令被拒时怎么说话——一句给屏幕、一句给观察层、一句给调用方。
// 它不写账本：被拒的动作从未记账（重放之前就停了）。

export function fail(message, code = "said") {
  reject(message);
  // 被拒的那一句交给观察层：一次调用一行，由 dispatcher 落。账本上仍然一个字也不多。
  refused(message, code);
  throw new Refused(message);
}

export const guard = (fn) => {
  try {
    return fn();
  } catch (err) {
    if (err?.refused) return undefined;
    if (err instanceof UnknownKindError) {
      // 账本比程序新时，拒绝是对的（折不动就是折不动），但话要指对路：
      // 这不是坏账，升级 deed 就能读。
      const notice = unknownKindNotice(err.kind, err.writer, currentVersion(), err.meaning);
      reject(notice.headline);
      console.error("  " + notice.advice);
      return undefined;
    }
    // 重放说「这不行」也是拒绝：它同样没写账本，也该在观测里留一行。
    // 少了这一步，只有手写的 fail() 会被数到，重放那道闸等于隐形。
    if (err instanceof Refusal) {
      reject(err.message);
      refused(err.message, err.code);
      return undefined;
    }
    reject(err?.message ?? String(err));
    return undefined;
  }
};

