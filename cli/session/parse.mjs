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
import { reject } from "./base.mjs";

// cli/session/parse.mjs：把命令行那一行认成开关表（SPEC 是唯一的开关来源）。
// 认不出的开关直接拒，并猜最接近的那一个——拼错的开关被静默吞掉是这里要防的事。

export function parse(argv, verb) {
  const spec = SPEC[verb];
  const booleans = new Set(spec.booleans ?? []);
  const repeat = new Set(spec.repeat ?? []);
  const given = new Map();
  const words = [];
  const put = (key, value) => {
    const seen = given.get(key);
    if (seen === undefined) given.set(key, [value]);
    else seen.push(value);
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) {
      words.push(token);
      continue;
    }
    const body = token.slice(2);
    const equals = body.indexOf("=");
    const name = equals > 0 ? body.slice(0, equals) : body;
    if (!spec.flags.includes(name)) {
      const guess = closest(name, spec.flags);
      throw new Error(
        "deed " + verb + " 不认 --" + name + " 这个开关" +
          (guess ? "：是不是 --" + guess + "？" : spec.flags.length === 0 ? "；deed " + verb + " 不收开关" : "；它认的是 --" + spec.flags.join("、--")),
      );
    }
    if (equals > 0) {
      put(name, body.slice(equals + 1));
      continue;
    }
    if (booleans.has(body)) {
      put(body, true);
      continue;
    }
    const next = argv[i + 1];
    if (next === undefined) {
      put(body, true);
      continue;
    }
    if (next.startsWith("--"))
      throw new Error("--" + body + " 的值不能以 -- 开头：值就是那一串的话，写成 --" + body + '="…"');
    put(body, next);
    i += 1;
  }
  const flags = {};
  for (const [key, values] of given) {
    if (values.length === 1) flags[key] = values[0];
    else if (repeat.has(key)) flags[key] = values;
    else
      throw new Error(
        "--" + key + " 只收一个值，这条命令里写了 " + values.length + " 遍：把要一起说的写成一条（--" + key + '="…"）',
      );
  }
  return { flags, words };
}
