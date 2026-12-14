// cli/verbs/submit/land.mjs：记完之后的三件事——清单按账本重画、核对结果说出来、下一步念一处。
import fs from "node:fs";
import { nextAction } from "../../../core/policy/step.mjs";
import { sessionById } from "../../../core/mechanisms/executors/session.mjs";
import { draft as planDraft } from "../../../core/mechanisms/executors/plan.mjs";
import { rel } from "../../../lib/store.mjs";
import { printNotices } from "../../../lib/notices.mjs";
import { ROOT, targetSession } from "../../session.mjs";
import { echoEach } from "../../submit/echo.mjs";
import empty from "./empty.mjs";

export default function land({ flags, file, doc, evs, said, brokenAfter }) {
  // 一条事件都没落、但有话要说：清单落后于账本（worker 交付之后清单本来不动）。
  // 账本一个字不写，把清单按账本重画一遍，然后说清为什么不用补 理由：。
  if (evs.length === 0) return empty({ flags, file, doc, said });
  // 落过账就把清单按账本重写一遍：新条目领到的号要写回去，不然下一次 submit
  // 会把同一个 ? 再加一条。文件里说过的话都已经在账本上，重写不丢东西。
  const after = sessionById(doc, evs[0].s ?? targetSession(doc, flags).id);
  fs.writeFileSync(file, planDraft(after) + "\n", "utf8");
  // 离开讨论阶段还没有计划文档、档案还没有名字：各提一次（事件驱动的提醒，不挡任何一步）。
  printNotices(ROOT, after, "submit");
  if (brokenAfter.length > 0) {
    console.log("记账之后核对 · 对不上就不算数：");
    for (const one of brokenAfter) console.log("  " + one);
    console.log("  把它补上再交一次（deed submit 会按账本重画清单），或者在那条交付里说清它为什么空着");
    process.exitCode = 1;
  }
  echoEach(evs, after);
  // 落得下去、但值得说一句的：清单落后于账本，已经按账本算，不必照旧规矩补 理由。
  for (const line of said) console.log("  说明 · " + line);
  console.log("记账 " + evs.length + " 条 · 清单 " + rel(ROOT, file));
  const step = nextAction(doc, doc.config);
  console.log("  下一步 · " + step.who + " · " + step.what + "：" + step.text);
  console.log("  " + step.command);
}
