// cli/verbs/deliver/area.mjs：这次到底动了哪些字节——拍一个检查点，剥掉别人交过的，再判有没有越界。
//
// 别人的基线早于这次交付，diff 会把别人交过的文件算进来：剥掉它们再判范围、再记。
// 一条路径归第一次记它的那条交付——这条活只说自己动过的。
import { lastCheckpoint, startOf } from "../../../core/facts/checkpoint.mjs";
import { outOfScope, underScope } from "../../../core/facts/claim.mjs";
import { byOthers, deliveryRange } from "../../../core/mechanisms/executors/delivery.mjs";
import { snapshot } from "../../../lib/checkpoint.mjs";
import { portsFor } from "../../../lib/ports.mjs";
import { ROOT, fail } from "../../session.mjs";

export default function area({ one, id, task, worker, before }) {
  const areas = (before.doc.project?.areas ?? []).map((area) => area.dir);
  let snap;
  try {
    const base = lastCheckpoint(one);
    snap = snapshot(ROOT, { parent: base, message: "deed deliver " + id, paths: areas });
  } catch (error) {
    fail("这个工作区还不能拍检查点：" + (error.message || error));
  }
  const range = deliveryRange({ task, nowSha: snap.sha, ports: portsFor(ROOT) });
  // 树里还躺着别人改好、没记账的文件时，它们也会出现在我的 diff 里。那不是我动的，也不是我越界：
  // 别人领着的、且在我这条范围之外的路径，一律不记、不拦——它本来就不归我。
  // （两条活的领取范围交叠在领的那一刻就被拒了，所以这里不会把「真的抢」放过。）
  const theirs = byOthers(one, id, startOf(task));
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
  return { snap, range, changed };
}
