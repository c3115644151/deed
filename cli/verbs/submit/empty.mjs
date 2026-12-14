// cli/verbs/submit/empty.mjs：账本一个字没写的那一批——要么没改动，要么清单落后于账本。
// 后者不该被误当成「什么都没做」，也不该逼人补一行 理由：：把清单按账本对齐，再说清为什么。
import fs from "node:fs";
import { draft as planDraft } from "../../../core/mechanisms/executors/plan.mjs";
import { rel } from "../../../lib/store.mjs";
import { ROOT, targetSession } from "../../session.mjs";

export default function empty({ flags, file, doc, said }) {
  if (said.length === 0) {
    console.error("  清单里没有要落的改动：改了哪一条再来一次");
    process.exitCode = 1;
    return;
  }
  for (const line of said) console.log("  说明 · " + line);
  const aligned = targetSession(doc, flags);
  fs.writeFileSync(file, planDraft(aligned) + "\n", "utf8");
  console.log("清单 · " + rel(ROOT, file) + " · 按账本对齐（账本没动）");
}
