import fs from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { nextAction } from "../../core/policy/step.mjs";
import { sessionById } from "../../core/policy/session.mjs";
import { changedPaths, rel, workspaceFingerprint, writeSnapshot } from "../../lib/store.mjs";
import { prints, weigh } from "../pins.mjs";
import { draft as planDraft, parse as parsePlan } from "../plan.mjs";
import { checkLanded } from "../../lib/landed.mjs";
import { ROOT, parse, load, transactMany, targetSession, nextId, fail, guard, undoesOf, commandSurface } from "../session.mjs";
import { numbersRefusal, planEvents } from "../submit-body.mjs";
import { cachedRun, runExpectations, runOnce, reusedRun, writeRunCache } from "../submit/run.mjs";
import { echoEach } from "../submit/echo.mjs";

// 这个 verb 只做记账：读盘、真跑 --run 与 期望、称字节、写账本、重画清单、印话。
// 清单到事件的翻译（顺序、段号、每一条落什么、拒在哪一句）在 cli/submit-body.mjs。


// 数由工具采。node --test 两种输出（TAP 的 # tests 与默认的 ℹ tests）都认；
// 命令不报条数时留 null——「没有数」与「数对不上」是两件事。
// 先后、段号、每一条落什么、拒在哪一句：都在 cli/submit-body.mjs 的 planEvents 里。

export default function submit(argv) {
    const { flags } = parse(argv, "submit");
    guard(() => {
      const file = path.join(ROOT, ".deed", "plan.md");
      if (!fs.existsSync(file)) fail("还没有清单：先 deed plan 出一份草稿，改完再 deed submit");
      const plan = parsePlan(fs.readFileSync(file, "utf8"));
      if (plan.problems.length > 0)
        fail("清单有 " + plan.problems.length + " 处看不懂，一个字都没落：" + "\n" + "  " + plan.problems.join("\n" + "  "));
      // 先跑，再量：--run 与期望都会动工作区（测试会写临时文件），
      // 记下的字节要以跑完之后磁盘上的为准。
      const command = flags.run === undefined ? null : String(flags.run);
      // 先问账本：同一条命令、同一份字节，上一次跑出来的结果还算数。
      const { events: past } = load();
      const stamp = command === null ? null : workspaceFingerprint(ROOT);
      // 名字别跟下面的任务表撞：这里说的是"上一次那次跑"，不是"账本里已有的条目"。
      const earlierRun = command === null ? null : reusedRun(past, command, stamp) ?? cachedRun(command, stamp);
      const observed = command === null ? null : earlierRun ? earlierRun : runOnce(command);
      // 真跑过的结果先落进缓存：这一次就算被拒，下一次同一份字节不必再跑一遍。
      if (command !== null && !earlierRun) writeRunCache(observed.fingerprint, observed);
      if (observed) {
        if (observed.exit !== 0)
          fail("--run 的命令没有跑通（退出 " + observed.exit + "）：这份东西不成立，先别记账" +
            (observed.tail ? "；最后几行：" + observed.tail : ""));
        if (observed.fail !== null && observed.fail !== 0)
          fail("--run 的命令报了 " + observed.fail + " 条失败（" + observed.pass + "/" + observed.tests + " 通过）：红了不能记成交付");
      }
      // --run 只给这一次真交的那几条核数：清单里早就交过的条目还带着当时的数，
      // 拿今天跑的条数去核它们，等于每交一条就把整份清单判错一次。
      const { doc: peek } = load();
      const still = new Set(
        peek.sessions.flatMap((one) => one.tasks)
          .filter((task) => task.status !== "done" && task.status !== "accepted")
          .map((task) => task.id),
      );
      const expectsOf = new Map();
      const claiming = plan.items.filter((item) => item.box === "x" && item.id && item.claim && still.has(item.id));
      for (const item of claiming) {
        const bad = numbersRefusal(item, observed);
        if (bad) fail(bad);
        expectsOf.set(item.id, runExpectations(item));
      }

      // 称重与快照在锁外做：跑一遍工作区是慢的那一半，锁里只做判与落。
      const scanned = changedPaths(ROOT);
      const sizes = weigh(ROOT, scanned.changed);
      // 同一路径可能被换成同尺寸的另一份，字节数看不出来：当场把内容也算一遍。
      const shas = prints(ROOT, scanned.changed);
      // 记账之后核对发现的对不上的交付：对上了才安静，对不上要以非零退出码结束——
      // 只印一行的话，读的人照样往下走，那条记录就永远是"看着成立"。
      const brokenAfter = [];
      const { doc, evs } = transactMany(
        flags,
        (doc0) => {
          const one = targetSession(doc0, flags);
          if (one.closeKind)
            fail("这一期已经" + (one.closeKind === "signed" ? "签收" : "搁下") + "：账本不往回改；要接着做就记一轮，会话自己开新一期");
          // 清单到事件的那一半是纯的：给它清单、这一期的账本快照、以及这里量出来/跑出来的事实，
          // 它吐出 { events, refusals }。被拒的那一句仍在这个位置说出来——印、置退出码都是同一处。
          const outcome = planEvents({
            plan,
            session: one,
            firstNumber: Number(nextId(doc0, "T").slice(1)),
            surface: commandSurface(),
            undoOf: undoesOf,
            observed,
            earlierRun,
            changed: scanned.changed,
            bytes: sizes,
            sha: shas,
            expectsOf,
          });
          if (outcome.refusals.length > 0) fail(outcome.refusals[0]);
          return outcome.events;
        },
        (stamped) => {
          // 只有真交付过才刷新基线：一次只加条目或只领号的 submit 如果也刷新，
          // 工作区里那些改动就被它吃掉了——下一条交付看起来什么都没动。
          if (stamped.some((ev) => ev.k === "task.done")) writeSnapshot(ROOT, scanned.now);
          // 记账之后只留一句：这一步真的跑过。没有这一行，谁也不知道它跑没跑。
          if (earlierRun) console.log("复用上一次的跑 · " + earlierRun.command + " · 工作区自 " + earlierRun.at + " 起没变");
          // 记账之后再核一遍，不是核"记没记上"，是核"那句话指得到东西吗"：
          // 它点到的路径此刻在不在、是不是 0 字节的空壳。只在记账那一刻成立还不够——
          // 读账本的人看到的是这条记录，他没法回到那一刻；这里当场把说不通的说出来。
          const landed = stamped.filter((ev) => ev.k === "task.done");
          const checked = landed.filter((ev) => (ev.files ?? []).length > 0);
          brokenAfter.push(...checkLanded(ROOT, landed));
          if (checked.length > 0)
            console.log(
              brokenAfter.length > 0
                ? "记账后核对 · " + brokenAfter.length + " 条对不上"
                : "记账后核对 · " + checked.length + " 条都对得上当时那份内容",
            );
        },
      );
      // 落过账就把清单按账本重写一遍：新条目领到的号要写回去，不然下一次 submit
      // 会把同一个 ? 再加一条。文件里说过的话都已经在账本上，重写不丢东西。
      const after = sessionById(doc, evs[0].s ?? targetSession(doc, flags).id);
      fs.writeFileSync(file, planDraft(after) + "\n", "utf8");
      if (brokenAfter.length > 0) {
        console.log("记账之后核对 · 对不上就不算数：");
        for (const one of brokenAfter) console.log("  " + one);
        console.log("  把它补上再交一次（deed submit 会按账本重画清单），或者在那条交付里说清它为什么空着");
        process.exitCode = 1;
      }
      echoEach(evs, after);
      console.log("记账 " + evs.length + " 条 · 清单 " + rel(ROOT, file));
      const step = nextAction(doc, doc.config);
      console.log("  下一步 · " + step.who + " · " + step.what + "：" + step.text);
      console.log("  " + step.command);
    });
};
