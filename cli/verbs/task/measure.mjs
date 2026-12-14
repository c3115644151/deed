// cli/verbs/task/measure.mjs：一条交付到底动了什么，以及「这批改动是不是别人的」。
//
// 量的是「条目自己的起点到现在这一棵」：后一条的起点是上一条的终点，所以区间会重叠——
// 两条规矩因此必须和 submit 那条路一字不差（§12.3）：
//  1. 一条路径归第一次记它的那条交付：别人在我开工之后交过的路径，不算我动过（不进 changed）；
//  2. 我开工之前就已经脏的文件记进 preDirty：它们在基线里就改过，读的人要分得出哪几行是我写的。
import { diffStat } from "../../../lib/checkpoint.mjs";
import { parentOf, startOf } from "../../../core/facts/checkpoint.mjs";
import { snap, rangeOf } from "../../submit/checkpoint.mjs";
import { ROOT, targetSession, transact } from "../../session.mjs";

// 我开工之后、别人交过的路径。比我早的交付是历史——它们也交过同一批文件，
// 但那是我接手之前的事，我现在又改了，就该算我的。
const takenSince = (one, id, since) =>
  new Set(
    (one.tasks ?? [])
      .filter((other) => other.id !== id)
      .flatMap((other) =>
        (other.evidence ?? [])
          .filter((ev) => !since || String(ev.at ?? "") > since)
          .flatMap((ev) => ev.changed ?? []),
      ),
  );

// 开工那一刻就已经脏的文件：基线与它的父之间的差。
const dirtyBefore = (task) => {
  const base = startOf(task);
  const parent = parentOf(task);
  return base && parent && base !== parent ? (diffStat(ROOT, parent, base)?.paths ?? []) : [];
};

export const measure = ({ before, one, target, id }) => {
  const shot = snap(ROOT, one, "deed task done " + id, before.project ?? null);
  const range = rangeOf(ROOT, target, shot.sha);
  const raw = (range.paths ?? []).filter((path) => !/\.deed(\/|$)/u.test(path));
  const taken = takenSince(one, id, target.createdAt ? String(target.createdAt) : null);
  const changed = raw.filter((path) => !taken.has(path));
  const dirty = new Set(dirtyBefore(target));
  const preDirty = changed.filter((path) => dirty.has(path));
  return { shot, range, raw, changed, preDirty };
};

// 记下那条命令跑了什么：形状是「要么一个数，要么 null」——没有条数时写 null，不能省略这个键，
// 省略之后校验读到的是 undefined，交付会被自己的校验拒掉。
export const runField = (observed) => {
  if (!observed) return null;
  return {
    command: observed.command,
    exit: observed.exit,
    tests: observed.tests ?? null,
    pass: observed.pass ?? null,
    fail: observed.fail ?? null,
    ...(Number(observed.expectExit ?? 0) !== 0 ? { expectExit: observed.expectExit } : {}),
    ...(observed.fingerprint ? { fingerprint: observed.fingerprint } : {}),
    at: observed.at,
  };
};

// 记账那一笔：谁交的、交了哪句话、动了哪些路径（别人交过的已剥掉，开工前就脏的另记一格）。
export const record = ({ flags, id, claim, worker, run, checked, shot, range, changed, preDirty }) => {
  const { doc: after } = transact(flags, (doc) => {
    const now = targetSession(doc, flags);
    return {
      k: "task.done",
      s: now.id,
      id,
      evidence: claim,
      by: worker ?? "agent",
      ...(worker ? { owner: worker } : {}),
      ...(run ? { run } : {}),
      files: changed.map((path) => ({ path })),
      changed,
      ...(preDirty.length > 0 ? { preDirty } : {}),
      ...(checked.length > 0 ? { checked } : {}),
      ck: { sha: shot.sha, ...range },
    };
  });
  return after;
}