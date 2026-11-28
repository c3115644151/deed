// The command surface. Every verb appends an event; none of them edit state
// directly, because there is no state to edit -- only a ledger to extend.
//
// The order inside a verb is the contract: fold it first, write it second. An
// action that would make the ledger unreadable is refused before it lands, so a
// single slip (done twice, judging a sealed segment) cannot brick the workspace.
// Every verb that reads then writes holds the lock while it does both.

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { digest } from "../core/digest.mjs";
import { fold } from "../core/fold.mjs";
import { onTheSheet } from "../core/facts/sheet.mjs";
import { findStaleTasks } from "../core/stale.mjs";
import { refused } from "./trace.mjs";
import { EVENT_VERSION, UnknownKindError, validateEvent } from "../core/events/index.mjs";
import { currentVersion, unknownKindNotice } from "../lib/version.mjs";
import { projectState } from "../core/checks.mjs";
import { treeOf } from "../lib/tree.mjs";
import { countIn, tasksIn } from "../core/policy/task.mjs";
import { currentSession, goalOf, pressure, reading, sessionById } from "../core/policy/session.mjs";
import { debt } from "../core/policy/sign/debt.mjs";
import { signBlockers } from "../core/policy/sign/blockers.mjs";
import { nextAction } from "../core/policy/step.mjs";
import { openSegment } from "../core/policy/segment.mjs";
import { reviewOf } from "../core/policy/review/verdict.mjs";
import { configDrift } from "../core/policy/review/drift.mjs";
import { reviewState } from "../core/policy/review/state.mjs";
import { userTurns } from "../core/facts/turns.mjs";
import { append, appendMany, paths, readConfigFile, readEvents, withLock } from "../lib/store.mjs";
import { SPEC, closest } from "./spec.mjs";
import { stamp0 } from "../lib/format.mjs";

export { ROOT, sameJson, stamp } from "./session/base.mjs";
export { Refused } from "./session/base.mjs";



export { parse } from "./session/parse.mjs";
export { fail, guard } from "./session/report.mjs";
export { reject } from "./session/base.mjs";

// 接过的目录：审查设置落过盘（.deed/config.json）。只看这一个文件，不猜。
export { load, transact, transactMany } from "./session/write.mjs";

export { session, targetSession, nextId, period, undoesOf, split, list, show, commandSurface } from "./session/look.mjs";

export { printState, optionalBlock } from "./session/state.mjs";


