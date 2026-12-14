// cli/verbs/review/prepare.mjs：这一次针对哪几段，每一段的 plan 是什么——每一段都算完才出门。
// 判定模块只问"在不在 / 写的是什么"：读盘这一步仍是外壳的（route.mjs 分路，report.mjs 说话）。
import fs from "node:fs";
import path from "node:path";
import { fail, load, targetSession } from "../../session.mjs";
import { ROOT } from "../../session.mjs";
import { reviewPlan } from "../../review/route.mjs";

export default function prepare(flags) {
  const { doc } = load();
  // 一次给几段：`--segment S01.1,S02.1` 或写两遍 --segment。只对「出清单」成立——
  // 结论、撤回、解释都只针对一份，给多份就是没说清是哪一份。
  const wantedList = [...new Set([flags.segment ?? ""].flat().flatMap((one) => String(one).split(",")).map((one) => one.trim()).filter(Boolean))];
  if (wantedList.length > 1 && (flags.submit || flags.withdraw || flags.due || flags.rebut))
    fail("--segment 一次给多段只对出清单成立：结论、撤回、解释都只针对一份");
  // 段号自己就能定位这一期：S04.1 只有一份档案拥有它。从前这里只认「当前聚焦」
  // 那一份，于是审另一份要先 deed session S04、审完再换回来——账本里多出一串焦点跳转。
  const ownerOf = (id) => (id ? doc.sessions.find((one) => one.segments.some((seg) => seg.id === id)) ?? null : null);
  const missing = wantedList.filter((id) => !ownerOf(id));
  if (missing.length > 0) {
    const have = doc.sessions.flatMap((one) => one.segments.map((seg) => seg.id));
    fail("账本里没有段 " + missing.join("、") + "：有的是 " + (have.join("、") || "（还没有段）"));
  }
  const probe = { exists: (file) => fs.existsSync(path.resolve(ROOT, file)) };
  const read = (file) => fs.readFileSync(path.resolve(ROOT, file), "utf8");
  // 多段：先把每一段的 plan 都算出来。任何一段说不通，一份都不出——
  // 否则人会拿到半批清单，然后忘记另一半为什么没有。
  const targets = wantedList.length === 0 ? [{ id: null, session: targetSession(doc, flags) }] : wantedList.map((id) => ({ id, session: ownerOf(id) }));
  const plans = targets.map(({ id, session }) => ({
    id,
    session,
    plan: reviewPlan({ flags: { ...flags, segment: id ?? undefined }, doc, session, probe, read }),
  }));
  const refused = plans.filter((one) => one.plan.refusal);
  if (refused.length > 0)
    return fail(refused.length === 1 ? refused[0].plan.refusal : refused.map((one) => "  " + (one.id ?? one.session.id) + " · " + one.plan.refusal).join("\n"));
  return plans;
}
