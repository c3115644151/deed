// cli/session/state/next.mjs：屏幕下半截——下一步那一步、两条路、要改的清单、可用动词、账本行数。
import fs from "node:fs";
import path from "node:path";

import { nextAction } from "../../../core/policy/step.mjs";
import { verbsFor } from "../../../core/policy/verbs.mjs";
import { paths, rel } from "../../../lib/store.mjs";
import { tasksOf } from "../../../lib/session-dir.mjs";
import { ROOT } from "../base.mjs";

const PLAN_EDITS = new Set(["deliver", "fail-stuck", "fail-stuck-deferred"]);

export function next(doc, config, open, events) {
  const step = nextAction(doc, config, open);
  console.log("");
  console.log("下一步 · " + step.who + " · " + step.what + "：" + step.text);
  // 下一步要改清单时，先给那份文件的路径和该写的那一行，再给命令：
  // 句子说「勾上这一条」，读者得知道在哪勾。路径只有这一层算得出来（core 不读盘）。
  // 两条交付路：submit 读整份清单（一个人做时用它），deliver 只交自己领的那一条（被领走时只有它能交）。
  // 两条都成立，可读者只看见其中一条命令——他不是每次都记得哪条对哪条。
  if (open && (step.kind === "deliver" || step.who === "worker"))
    console.log(
      "  两条路 · " +
        (step.who === "worker"
          ? "这一条已经被人领走：用 deed deliver <编号> --worker <名字> 交（submit 读整份清单，带不了 worker 身份）"
          : "没人领这一条：deed task done <编号> --claim \"…\" 一条命令就交完；多人做时先 deed claim，再由领的人 deed deliver；改清单再 submit 也成立"),
    );
  if (open && PLAN_EDITS.has(step.kind)) {
    const file = tasksOf(ROOT, open);
    if (fs.existsSync(file)) console.log("  清单 · " + rel(ROOT, file) + "（要改文件就这样改：勾上这一条，紧跟一行「交付：跑了什么、结果几比几」，再 deed submit）");
  }
  // 开段那一步最容易连撞三次：段标题留空、方框写 ?、标准只认两种写法（引号是字面的）。
  // 命令一条就做完（领号、开段、记标准），所以先给命令；要改文件的那三行跟在后面，作为另一条路。
  if (open && step.kind === "open-segment") {
    const file = tasksOf(ROOT, open);
    console.log("  两条路 · 上面那条命令开段并记下第一条；改文件的话照这三行写（段标题留空、方框写 ?）：");
    console.log("    ## 段");
    console.log("    - [?] 一条要说清的事");
    console.log("      标准：期望：npm test => 129 pass");
    console.log("  清单 · " + rel(ROOT, file));
  }
  console.log("  " + step.command);
  // 这一步还能敲哪些动词：与 state --json 的 next.allowed 是同一张表（core/policy/verbs）。
  const allowed = verbsFor(step.kind).filter((one) => one !== "help");
  if (allowed.length > 0) console.log("  可用 · " + allowed.join(" · ") + "（deed <动词> --help 看开关）");
  console.log("");
  if (!fs.existsSync(paths(ROOT).ledger)) console.log("还没有账本 · deed init 之后才有");
  else console.log("账本 " + events.length + " 条 · " + (path.relative(ROOT, paths(ROOT).ledger) || ".deed/ledger"));
  console.log("");
}