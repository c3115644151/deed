// cli/verbs/submit/prepare.mjs：清单这一面——先有清单（没有就现写一份草稿），再看它能不能整个落下去。
// 数由工具采；命令不报条数时留 null——「没有数」与「数对不上」是两件事（那一条在 submit-body.mjs）。
import fs from "node:fs";
import { draft as planDraft, parse as parsePlan } from "../../../core/mechanisms/executors/plan.mjs";
import { ensureNotes, ensureSessionDirs, tasksOf } from "../../../lib/session-dir.mjs";
import { ensureDirs, rel } from "../../../lib/store.mjs";
import { ROOT, fail, load, targetSession } from "../../session.mjs";

// 清单还没有时现写一份草稿，再让人照文件头写第一条：一条命令走到黑。
// 从前这里直接拒「先 deed plan」，而 state 那一步给的命令就是 deed plan——
// 一条命令被叫了两次，第二次必撞「清单已在」。开段只需要一条命令能用。
const draft = (file, aimed) => {
  const aimedGoal = String(aimed.goal?.text ?? "").trim();
  if (!aimedGoal)
    fail('还在讨论域：先写目标句，再交清单——deed goal "一句话说清这一期要做成什么"，或写在清单第一行');
  ensureDirs(ROOT);
  ensureSessionDirs(ROOT, aimed);
  ensureNotes(ROOT, aimed);
  fs.writeFileSync(file, planDraft(aimed) + "\n", "utf8");
  console.log("清单 · " + rel(ROOT, file) + " · 刚写出来 · " + aimed.tasks.length + " 条");
  console.log("  照文件头写第一条（标题 + 一行 标准：），写完再运行 deed submit");
};

export default function prepare(flags) {
  const aimed = targetSession(load().doc, flags);
  const file = tasksOf(ROOT, aimed);
  if (!fs.existsSync(file)) {
    draft(file, aimed);
    return null;
  }
  const plan = parsePlan(fs.readFileSync(file, "utf8"));
  const aimedGoal = String(aimed.goal?.text ?? "").trim();
  const planGoal = String(plan.goal ?? "").trim();
  if (!aimedGoal && (!planGoal || planGoal.startsWith("（还没写")))
    fail('还在讨论域：先写目标句，再交清单——deed goal "一句话说清这一期要做成什么"，或写在清单第一行');
  if (plan.problems.length > 0)
    fail("清单有 " + plan.problems.length + " 处看不懂，一个字都没落：" + "\n" + "  " + plan.problems.join("\n" + "  "));
  return { plan, file };
}
