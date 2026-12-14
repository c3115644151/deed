// cli/verbs/review/redraw.mjs：结论一落，这一段的样子就变了——清单是账本画出来的。
// 文件里还勾着的那几条会让下一个读的人以为它们还交着：落完结论就重画一遍。
import fs from "node:fs";
import { draft as planDraft } from "../../../core/mechanisms/executors/plan.mjs";
import { tasksOf } from "../../../lib/session-dir.mjs";
import { ROOT } from "../../session.mjs";

export default (after, id) => {
  const home = after.sessions.find((one) => one.id === id);
  if (!home) return;
  const file = tasksOf(ROOT, home);
  if (!fs.existsSync(file)) return;
  fs.writeFileSync(file, planDraft(home) + "\n", "utf8");
};
