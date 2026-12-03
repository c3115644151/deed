// cli/submit/delivery.mjs
// 这一次交付指着什么、落成哪一条 task.done。这份文件只回答这一个问题：
// 勾上了的这一条，现在能不能交、交的时候要带哪些事实。
import { takingSegment } from "../../core/policy/segment.mjs";
import { pointsAt } from "../../core/events/work-done.mjs";
import { onTheSheet } from "../../core/facts/sheet.mjs";
import { refuse } from "./refusal.mjs";
import { underReview } from "../../core/policy/phrase/segment.mjs";
import { queuedRefusal, notYet } from "../../core/policy/gate/queued.mjs";
import { alreadyDelivered } from "./redelivery.mjs";

export const deliver = (ctx, item, task) => {
  if (item.box !== "x") return false;
  // 判过（accepted）的条目在清单里也是勾着的：它已经交过、也有人判过，
  // 再交一次既没有意义，也会撞上「已关闭的段不能再改」。
  // 但已经交付过的条目再勾一次不是在说"交过了"，而是在试"再交一版"——
  // 那种尝试要看这一段冻没冻：冻着就当场拒（在审 / 等你判决），没冻就说清先撤回。
  if (task.status === "done" || task.status === "accepted") return alreadyDelivered(ctx, item, task);
  const { one, by, observed, earlierRun, changed, expectsOf } = ctx;
  const take = takingSegment(one);
  const home = one.segments.find((seg) => seg.id === task.segment);
  // 新条目只要不在手上那份清单里，冻结就管不着它——它进的是下一份清单。
  // 句子只有 policy 那一份（写侧的门念的也是它）：命令面先说，所以人看到的就是这一句。
  if (task.status === "todo" && home && onTheSheet(one, task.segment, task.id)) refuse(underReview(task.segment));
  if (!take)
    refuse(item.id + " 在段 " + task.segment + " 里，还没有收活的那一段：先在清单里排一段，或者等这一段关上");
  // 排队那一段拒不拒，问 policy 那一份（这里原来自己又写了一遍条件，与写侧的门各说各话）。
  const queued = queuedRefusal(task, home, one);
  if (queued) refuse(queued);
  if (!item.claim) refuse(item.id + " 勾上了，但没有写一行 交付：——勾上就是交付，得写清跑了什么、结果几比几");
  // 一条交付指着什么：现在由检查点回答——它开工那一棵到现在这一棵之间的差就是范围。
  // 一个字节都没动的交付（写计划、改文档）也照样成立：范围是 0 不是假话，它就是没动。
  // 旧账本里没有检查点的行照旧由 files/changed/expects 回答（core/events/work-done.mjs 的 pointsAt）。
  const shape = {
    ck: { sha: ctx.snap.sha },
    changed,
    files: changed.map((one) => ({ path: one })),
    expects: expectsOf.get(item.id) ?? [],
  };
  if (!pointsAt(shape))
    refuse(
      item.id +
        " 勾上了，但这一条既拍不出检查点、也没有一条当场能跑出来的 期望：——交付总得指着点什么：" +
        "要么补上 期望：<命令> => <要看到的话>（记账前会真跑一遍），要么先有个自己的 git 仓库",
    );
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
            ...(observed.at === earlierRun?.at ? { reused: true } : {}),
          },
        }
      : {}),
    ...((expectsOf.get(item.id) ?? []).length > 0 ? { expects: expectsOf.get(item.id) } : {}),
    files: changed.map((one) => ({ path: one })),
    changed,
    // 终点检查点与它这一段真正动过的东西：起点与终点之间（§12.3）。
    ck: { sha: ctx.snap.sha, ...ctx.rangeOf(task) },
  });
  return true;
};
