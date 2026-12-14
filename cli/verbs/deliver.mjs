import { snapshot } from "../../lib/checkpoint.mjs";
import { lastCheckpoint } from "../../core/facts/checkpoint.mjs";
import { byOthers, deliveryRange } from "../../core/mechanisms/executors/delivery.mjs";
import { startOf } from "../../core/facts/checkpoint.mjs";
import { outOfScope, underScope } from "../../core/facts/claim.mjs";
import { segmentRefusal } from "../../core/policy/claim.mjs";
import { taskOf } from "../../core/facts/task.mjs";
import { portsFor } from "../../lib/ports.mjs";
import { ROOT, parse, guard, load, transact, targetSession, fail } from "../session.mjs";
import { workerOf } from "../session/claim.mjs";
import { observeRun } from "../submit/observed.mjs";
import { runFileChecks } from "../submit/run.mjs";
import { sayRun } from "../submit/run.mjs";
import { runGate } from "../submit/gate.mjs";

// deliver: worker 交自己领的那一条。与 submit 分开，是因为 submit 读的是整份清单；
// 多个 worker 同时改同一份 tasks.md 会互相踩。deliver 只写自己那条 task.done。
export default function deliver(argv) {
  const { flags, words } = parse(argv, "deliver");
  const id = String(words[0] ?? "").trim();
  guard(() => {
    if (!id) fail("要指定交哪一条：deed deliver T1 --claim \"跑了什么、结果几比几\"");
    if (!flags.claim) fail("交付要写一句 交付：跑了什么、结果几比几（--claim \"…\"）");
    const before = load();
    const one = targetSession(before.doc, flags);
    const task = taskOf(one, id);
    if (!task.claim)
      fail(
        "条目 " + id + " 还没有人领：先 deed claim " + id + ' --worker <你的名字> --paths "…"' + "（名字也可以写在 DEED_WORKER 里；有多人才需要这一步）",
      );
    const worker = workerOf(flags);
    if (task.claim.worker !== worker)
      fail("条目 " + id + " 由 " + task.claim.worker + " 领走：" + worker + " 不能替他交付");
    if (task.status !== "todo" && task.status !== "done")
      fail("条目 " + id + " 不在未做状态（" + task.status + "）：不能交付");
    const segment = segmentRefusal(one, task);
    if (segment) fail(segment);
    // 标准里指着文件的那些（看：<路径> 里写着「…」）：交付前当场核一遍。
    const checked = runFileChecks({ id, criteria: task.criteria });
    const command = flags.run === undefined ? null : String(flags.run);
    const expectExit = flags["expect-exit"] === undefined ? 0 : Number(flags["expect-exit"]);
    if (!Number.isInteger(expectExit) || expectExit < 0 || expectExit > 255)
      fail("--expect-exit 要写成 0–255 的整数：" + String(flags["expect-exit"]) + "；它说的是那条命令要退出几");
    if (expectExit !== 0 && command === null) fail("--expect-exit 要跟着 --run 一起用：它说的是 --run 那条命令要退出几");
    const { earlierRun, observed } = observeRun({ root: ROOT, past: before.events, command, expectExit });
    runGate(observed, expectExit);
    const areas = (before.doc.project?.areas ?? []).map((area) => area.dir);
    let snap;
    try {
      const base = lastCheckpoint(one);
      snap = snapshot(ROOT, { parent: base, message: "deed deliver " + id, paths: areas });
    } catch (error) {
      fail("这个工作区还不能拍检查点：" + (error.message || error));
    }
    const range = deliveryRange({ task, nowSha: snap.sha, ports: portsFor(ROOT) });
    // 别人的基线早于这次交付，diff 会把别人交过的文件算进来：剥掉它们再判范围、再记。
    // 一条路径归第一次记它的那条交付——这条活只说自己动过的。
    const theirs = byOthers(one, id, startOf(task));
    // 树里还躺着别人改好、没记账的文件时，它们也会出现在我的 diff 里。那不是我动的，也不是我越界：
    // 别人领着的、且在我这条范围之外的路径，一律不记、不拦——它本来就不归我。
    // （两条活的领取范围交叠在领的那一刻就被拒了，所以这里不会把「真的抢」放过。）
    const heldElsewhere = (one.tasks ?? [])
      .filter((other) => other.id !== id && other.claim)
      .flatMap((other) => other.claim.paths ?? []);
    const changed = (range.paths ?? []).filter(
      (path) => !theirs.has(path) && !(task.claim && !task.claim.paths.some((scope) => underScope(path, scope)) && heldElsewhere.some((scope) => underScope(path, scope))),
    );
    const outside = outOfScope(task, changed);
    if (outside)
      fail(
        "交付碰了 " + outside + "，不在 " + worker + " 领取的范围（" + task.claim.paths.join("、") + "）里：" +
          "别人的改动还没进账本时也会算在你头上——等对方先交，或用 git stash 把那部分搁一边；" +
          "真要自己碰这块范围，同一个 worker 再领一次就是改范围：deed claim " + id + " --worker " + worker + " --paths \"" + [...task.claim.paths, outside].join(",") + "\"",
      );
    const { ev } = transact(flags, (doc0) => {
      const now = targetSession(doc0, flags);
      const current = taskOf(now, id);
      if (!current.claim || current.claim.worker !== worker)
        fail("条目 " + id + " 的领取已经变了：重新 deed claim 再来交");
      return {
        k: "task.done",
        s: now.id,
        id,
        evidence: String(flags.claim),
        by: worker,
        owner: worker,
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
        files: changed.map((one) => ({ path: one })),
        changed,
        ...(checked.length > 0 ? { checked } : {}),
        ck: { sha: snap.sha, ...range },
      };
    });
    console.log("交付 · " + id + " · " + worker + " · " + (changed.length ? changed.join("、") + "（deed diff " + id + " 看逐行）" : "没有改动字节"));
    // 当场跑了什么、退出几比几：纸上说「核过了」而没有那一行，读的人只能信或不信。
    sayRun(observed, { reused: observed !== null && observed.at === earlierRun?.at });
    console.log("  范围 · " + ev.ck.sha.slice(0, 7));
  });
}
