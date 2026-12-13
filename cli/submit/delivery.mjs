// cli/submit/delivery.mjs
// 这一次交付指着什么、落成哪一条 task.done。这份文件只回答这一个问题：
// 勾上了的这一条，现在能不能交、交的时候要带哪些事实。
import { byOthers } from "../../core/mechanisms/executors/delivery.mjs";
import { startOf } from "../../core/facts/checkpoint.mjs";
import { takingSegment } from "../../core/policy/segment.mjs";
import { onTheSheet } from "../../core/facts/sheet.mjs";
import { refuse } from "./refusal.mjs";
import { queuedRefusal, notYet } from "../../core/policy/gate/queued.mjs";
import { alreadyDelivered } from "./redelivery.mjs";

export const deliver = (ctx, item, task) => {
  if (item.box !== "x") return false;
  // 判过（accepted）的条目在清单里也是勾着的：它已经交过、也有人判过，
  // 再交一次既没有意义，也会撞上「已关闭的段不能再改」。
  // 但已经交付过的条目再勾一次不是在说"交过了"，而是在试"再交一版"——
  // 那种尝试要看这一段冻没冻：清单在审查者手上就当场拒，没冻就说清先撤回。
  if (task.status === "done" || task.status === "accepted") return alreadyDelivered(ctx, item, task);
  const { one, by, observed, earlierRun, expectsOf } = ctx;
  const take = takingSegment(one);
  const home = one.segments.find((seg) => seg.id === task.segment);
  // 新条目只要不在已发出的那份清单里，冻结就管不着它——它进的是下一份清单。
  // 句子只有 policy 那一份（写侧的门念的也是它）：命令面先说，所以人看到的就是这一句。
  if (!take)
    refuse(item.id + " 在段 " + task.segment + " 里，还没有接收交付的那一段：先 deed task add \"标题\" --criteria '期望：…' 开一段（改清单再 submit 也行），或者等这一段关上");
  // 排队那一段拒不拒，问 policy 那一份（这里原来自己又写了一遍条件，与写侧的门各说各话）。
  const queued = queuedRefusal(task, home, one);
  if (queued) refuse(queued);
  if (!item.claim)
    refuse(
      item.id + " 勾上了，但没有写一行 交付：——勾上就是交付，得写清跑了什么、结果几比几。" +
        "照这样写：交付：改了 src/a.mjs；npm test 416/416 通过",
    );
  // 一条交付指着什么：由检查点回答——它开工那一棵到现在这一棵之间的差就是范围（§12.3）。
  // 一个字节都没动的交付（写计划、改文档）也照样成立：范围是 0 不是假话，它就是没动。
  // 这里不再另扫一遍工作区：同一件事只由 git 量一次，路径来自 ck.paths。
  // 别人已经交过的路径不算这一条的：基线的 diff 照样会把它算进来（§12.3）。
  // 归属只有一条规则——一条路径归第一次记它的那条交付——入口不同也不改它。
  const theirs = byOthers(one, item.id, startOf(task));
  const range = ctx.rangeOf(task);
  const touched = (range.paths ?? []).filter((path) => !theirs.has(path));
  // 这条开工之前就脏的那些文件：它们在条目的基线里就已经改过，不该算这一条「动过」。
  // 从前它们会和这一条一起记进 changed，审查者就分不清哪几行是这条交付写的。
  const dirtyBefore = new Set(ctx.preDirtyOf?.(task) ?? []);
  ctx.specs.push({
    k: "task.done",
    s: one.id,
    id: item.id,
    evidence: item.claim,
    by,
    // run 记下这次数的出处：同一份字节上跑过一次就带着那次指纹与时刻，
    // 复用的说明白它复用的是哪一次——复制来的数字和"同一份字节上的真跑"要分得开。
    ...(observed
      ? {
          run: {
            command: observed.command,
            exit: observed.exit,
            tests: observed.tests,
            pass: observed.pass,
            fail: observed.fail,
            fingerprint: observed.fingerprint,
            at: observed.at,
            ...(Number(observed.expectExit ?? 0) !== 0 ? { expectExit: observed.expectExit } : {}),
            ...(observed.at === earlierRun?.at ? { reused: true } : {}),
          },
        }
      : {}),
    ...((expectsOf.get(item.id) ?? []).length > 0 ? { expects: expectsOf.get(item.id) } : {}),
    ...((ctx.checkedOf?.get(item.id) ?? []).length > 0 ? { checked: ctx.checkedOf.get(item.id) } : {}),
    files: touched.map((one) => ({ path: one })),
    changed: touched,
    // 哪几个是这条开工之前就已经脏的：照样算进范围（可能这条又改了它），
    // 但账本里要说出来——审查者才知道哪几行不是这条交付写的。
    ...(touched.some((one) => dirtyBefore.has(one)) ? { preDirty: touched.filter((one) => dirtyBefore.has(one)) } : {}),
    // 终点检查点与它这一段真正动过的东西：起点与终点之间（§12.3）。
    ck: { sha: ctx.snap.sha, ...range },
  });
  return true;
};
