// cli/verbs/task/measure.mjs：一条交付到底动了什么，以及「这批改动是不是别人交过的」。
//
// 量的是「条目自己的起点到现在这一棵」：后一条的起点是上一条的终点，所以区间会重叠，
// 同一份改动可能同时出现在两条里——下面的 takenSince 就是为这件事写的，别挪走。
import { snap, rangeOf } from "../../submit/checkpoint.mjs";
import { ROOT, targetSession, transact } from "../../session.mjs";

// 我开工之后、别人交过的那批路径：它们的改动不该记成我的（那是历史，我后来又改了同一批文件）。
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

// 交付要记的那一份范围：拍一个检查点，把 .deed 自己写的行剔掉（钩子每轮往账本写一行）。
export const measure = ({ before, one, target, id }) => {
  const shot = snap(ROOT, one, "deed task done " + id, before.project ?? null);
  const range = rangeOf(ROOT, target, shot.sha);
  const changed = (range.paths ?? []).filter((path) => !/\.deed(\/|$)/u.test(path));
  const taken = takenSince(one, id, target.createdAt ? String(target.createdAt) : null);
  const everyElsewhere = changed.length > 0 && changed.every((path) => taken.has(path));
  return { shot, range, changed, everyElsewhere };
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

// 记账那一笔：谁交的、交了哪句话、动了哪些路径。
export const record = ({ flags, id, claim, worker, run, checked, shot, range, changed }) => {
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
      ...(checked.length > 0 ? { checked } : {}),
      ck: { sha: shot.sha, ...range },
    };
  });
  return after;
};