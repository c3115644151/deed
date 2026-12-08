import fs from "node:fs";
import path from "node:path";
import { ensureDirs, rel } from "../../lib/store.mjs";
import { ensureNotes, ensureSessionDirs, tasksOf } from "../../lib/session-dir.mjs";
import { printNotices } from "../../lib/notices.mjs";
import { draft as planDraft } from "../../core/mechanisms/executors/plan.mjs";
import { ROOT, targetSession, fail } from "../session.mjs";
import { read } from "../command.mjs";

// 清单：人和 agent 改同一份文件，submit 一次记账。命令面因此只剩一个入口，
// 而「改了什么」由工作区快照自己称——清单上不写路径，也不写 sha256。
//
// 两个时候用得上：这一期还没有清单时写一份；清单被手改坏了（解析不了、或者某条的交付行
// 被删掉）时按账本重画一份——没有这一步，坏掉的那份只能靠人记得原本写的是什么。
export default read("plan", ({ doc, flags }) => {
  const one = targetSession(doc, flags);
  const file = tasksOf(ROOT, one);
  if (fs.existsSync(file) && !flags.redo)
    fail("清单已在 " + rel(ROOT, file) + "。直接编辑它，改完运行 deed submit；要按账本重画，加 --redo");
  ensureDirs(ROOT);
  ensureSessionDirs(ROOT, one);
  ensureNotes(ROOT, one);
  fs.writeFileSync(file, planDraft(one) + "\n", "utf8");
  console.log((flags.redo && fs.existsSync(file) ? "重画" : "清单") + " · " + rel(ROOT, file) + " · " + one.id + " · " + one.tasks.length + " 条");
  console.log("  编辑清单后运行 deed submit；写法印在文件开头。");
  // 讨论态到这里就算交棒了：一件活要开工，先看这一期要做成什么。
  // 不挡人（第一次用常常连名字都还没有），只是把「还没有目标句」说出来一次。
  if (!String(one.goal?.text ?? "").trim())
    console.log("  这一期还没有目标句。写在清单第一行「# 这一期要做成什么」之下，或运行 deed goal \"…\"；签收以它为标准");
  printNotices(ROOT, one, "plan");
});
