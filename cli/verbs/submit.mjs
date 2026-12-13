import fs from "node:fs";


import path from "node:path";

import { nextAction } from "../../core/policy/step.mjs";

import { sessionById } from "../../core/mechanisms/executors/session.mjs";

import { rel } from "../../lib/store.mjs";


import { draft as planDraft, parse as parsePlan } from "../../core/mechanisms/executors/plan.mjs";


import { ROOT, parse, load, transactMany, targetSession, nextId, fail, guard, undoesOf, commandSurface } from "../session.mjs";
import { ensureNotes, ensureSessionDirs, tasksOf } from "../../lib/session-dir.mjs";
import { ensureDirs } from "../../lib/store.mjs";
import { printNotices } from "../../lib/notices.mjs";

import { numbersRefusal, planEvents } from "../submit-body.mjs";

import { runExpectations, runFileChecks, sayRun } from "../submit/run.mjs";

import { afterStamped } from "../submit/after.mjs";
import { drySubmit } from "../submit/dry.mjs";
import { observeRun } from "../submit/observed.mjs";
import { echoEach } from "../submit/echo.mjs";
import { sayRefusals } from "../submit/say.mjs";

import { runGate } from "../submit/gate.mjs";

// 这个 verb 只做记账：读盘、真跑 --run 与 期望、称字节、写账本、重画清单、印话。
// 清单到事件的翻译（顺序、段号、每一条落什么、拒在哪一句）在 cli/submit-body.mjs。


// 数由工具采。node --test 两种输出（TAP 的 # tests 与默认的 ℹ tests）都认；
// 命令不报条数时留 null——「没有数」与「数对不上」是两件事。
// 先后、段号、每一条落什么、拒在哪一句：都在 cli/submit-body.mjs 的 planEvents 里。

export default function submit(argv) {
    const { flags } = parse(argv, "submit");
    guard(() => {
      const aimed = targetSession(load().doc, flags);
      const file = tasksOf(ROOT, aimed);
      // 清单还没有时现写一份草稿，再让人照文件头写第一条：一条命令走到黑。
      // 从前这里直接拒「先 deed plan」，而 state 那一步给的命令就是 deed plan——
      // 一条命令被叫了两次，第二次必撞「清单已在」。开段只需要一条命令能用。
      if (!fs.existsSync(file)) {
        const aimedGoal = String(aimed.goal?.text ?? "").trim();
        if (!aimedGoal)
          fail('还在讨论域：先写目标句，再交清单——deed goal "一句话说清这一期要做成什么"，或写在清单第一行');
        ensureDirs(ROOT);
        ensureSessionDirs(ROOT, aimed);
        ensureNotes(ROOT, aimed);
        fs.writeFileSync(file, planDraft(aimed) + "\n", "utf8");
        console.log("清单 · " + rel(ROOT, file) + " · 刚写出来 · " + aimed.tasks.length + " 条");
        console.log("  照文件头写第一条（标题 + 一行 标准：），写完再运行 deed submit");
        return;
      }
      const plan = parsePlan(fs.readFileSync(file, "utf8"));
      const aimedGoal = String(aimed.goal?.text ?? "").trim();
      const planGoal = String(plan.goal ?? "").trim();
      if (!aimedGoal && (!planGoal || planGoal.startsWith("（还没写")))
        fail('还在讨论域：先写目标句，再交清单——deed goal "一句话说清这一期要做成什么"，或写在清单第一行');
      if (plan.problems.length > 0)
        fail("清单有 " + plan.problems.length + " 处看不懂，一个字都没落：" + "\n" + "  " + plan.problems.join("\n" + "  "));
      // 先跑，再量：--run 与期望都会动工作区（测试会写临时文件），
      // 记下的字节要以跑完之后磁盘上的为准。
      const command = flags.run === undefined ? null : String(flags.run);
      // 这条命令要的是退出几：验证失败路径的交付（拒绝、--verify 的失败分支）本来就该非零。
      const expectExit = flags["expect-exit"] === undefined ? 0 : Number(flags["expect-exit"]);
      if (!Number.isInteger(expectExit) || expectExit < 0 || expectExit > 255)
        fail("--expect-exit 要写成 0–255 的整数：" + String(flags["expect-exit"]) + "；它说的是那条命令要退出几");
      if (expectExit !== 0 && command === null) fail("--expect-exit 要跟着 --run 一起用：它说的是 --run 那条命令要退出几");
      // --check：只看清单这一面落不落得下去，不记账、不真跑命令。
      // 它替掉的是「改一条、再来一条」：清单有 7 处说不通时，从前要 submit 七次才知道。
      const dry = flags.check === true;
      if (dry && command !== null) fail("--check 只看清单这一面，不真跑：去掉 --run；真记账时它才跑");

      if (dry) return drySubmit({ plan, doc: load().doc, flags });
      // --run 那一侧：跑没跑、复用哪一次、要不要落缓存，都在 submit/observed.mjs。
      const { earlierRun, observed } = observeRun({ root: ROOT, past: load().events, command, expectExit });
      runGate(observed, expectExit);
      sayRun(observed, { reused: earlierRun !== null });
      // --run 只给这一次真交的那几条核数：清单里早就交过的条目还带着当时的数，
      // 拿今天跑的条数去核它们，等于每交一条就把整份清单判错一次。
      const { doc: peek } = load();
      const still = new Set(
        peek.sessions.flatMap((one) => one.tasks)
          .filter((task) => task.status !== "done" && task.status !== "accepted")
          .map((task) => task.id),
      );
      // 标准是账本里的那一条，不是草稿上的一行：手改清单时把 标准： 删掉很常见，
      // 从前核文件用的是草稿那条（空的），于是「指着文件里那句话」的标准被静默跳过——
      // 交付照样记成「只是说法」，'核过' 一个字都没留下。
      const criteriaOf = new Map(peek.sessions.flatMap((one) => one.tasks).map((task) => [task.id, task.criteria ?? ""]));
      const expectsOf = new Map();
      const checkedOf = new Map();
      const claiming = plan.items.filter((item) => item.box === "x" && item.id && item.claim && still.has(item.id));
      for (const item of claiming) {
        const bad = numbersRefusal(item, observed);
        if (bad) fail(bad);
        expectsOf.set(item.id, runExpectations(item));
        // 标准里指着文件的那些（看：<路径> 里写着「…」）：记账前当场核一遍，不成立就不记。
        checkedOf.set(item.id, runFileChecks({ id: item.id, criteria: criteriaOf.get(item.id) ?? "" }));
      }

      // 路径不再单独扫一遍：范围由检查点量（这一批在 build 里拍一次），同一件事只有一个来源。
      // 记账之后核对发现的对不上的交付：对上了才安静，对不上要以非零退出码结束——
      // 只印一行的话，读的人照样往下走，那条记录就永远是"看着成立"。
      const brokenAfter = [];
      const said = [];
      const { doc, evs } = transactMany(
        flags,
        (doc0) => {
          const one = targetSession(doc0, flags);
          // 签收只是归档：往归档的档案里接着加活是允许的，它自己就变回活跃（状态是算出来的）。
          // 清单到事件的那一半是纯的：给它清单、这一期的账本快照、以及这里量出来/跑出来的事实，
          // 它吐出 { events, refusals }。被拒的那一句仍在这个位置说出来——印、置退出码都是同一处。
          const outcome = planEvents({
            plan,
            session: one,
            project: doc0.project ?? null,
            firstNumber: Number(nextId(doc0, "T").slice(1)),
            surface: commandSurface(),
            undoOf: undoesOf,
            observed,
            earlierRun,
            expectsOf,
            checkedOf,
          });
          if (outcome.refusals.length > 0) sayRefusals(outcome.refusals);
          said.push(...(outcome.said ?? []));
          return outcome.events;
          // allowEmpty：清单落后于账本时这一批没有事件可落，但那句话要说得出来。
        },
        (stamped) => {
          // 记账之后要说与要核的几件事（基线、复用的跑、对不上的交付）在 submit/after.mjs。
          brokenAfter.push(...afterStamped({ root: ROOT, stamped, earlierRun }));
        },
        // 只有「有话说」的空批才放过：清单落后于账本时，账本不写、话要说得出来。
        { allowEmpty: () => said.length > 0 },
      );
      // 一条事件都没落、但有话要说：清单落后于账本（worker 交付之后清单本来不动）。
      // 账本一个字不写，把清单按账本重画一遍，然后说清为什么不用补 理由：。
      if (evs.length === 0) {
        if (said.length === 0) {
          console.error("  清单里没有要落的改动：改了哪一条再来一次");
          process.exitCode = 1;
          return;
        }
        for (const line of said) console.log("  说明 · " + line);
        const aligned = targetSession(doc, flags);
        fs.writeFileSync(file, planDraft(aligned) + "\n", "utf8");
        console.log("清单 · " + rel(ROOT, file) + " · 按账本对齐（账本没动）");
        return;
      }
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
    });
};
