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
import { expectLines, numbersRefusal, planEvents } from "../submit-body.mjs";

// 这个 verb 只做记账：读盘、真跑 --run 与 期望、称字节、写账本、重画清单、印话。
// 清单到事件的翻译（顺序、段号、每一条落什么、拒在哪一句）在 cli/submit-body.mjs。


// 数由工具采。node --test 两种输出（TAP 的 # tests 与默认的 ℹ tests）都认；
// 命令不报条数时留 null——「没有数」与「数对不上」是两件事。
// 先后、段号、每一条落什么、拒在哪一句：都在 cli/submit-body.mjs 的 planEvents 里。

const summary = (text) => {
  const num = (name) => {
    const hit = new RegExp("(?:^# " + name + " |\u2139 " + name + " )(\\d+)", "mu").exec(text);
    return hit ? Number(hit[1]) : null;
  };
  return { tests: num("tests"), pass: num("pass"), fail: num("fail") };
};

// 自己是在测试进程里被调起来的（node --test 会给子进程设 NODE_TEST_CONTEXT）：
// 把那个变量带进被测命令，它的总结行会换成另一种格式，条数就采不到。
const cleanEnv = () => {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return env;
};

const runOnce = (command) => {
  // 跑之前取指纹：命令自己可能写工作区（测试会造临时文件），跑完之后那份字节
  // 已经不是"我要交的那份"了——记的是它跑之前站的那一版。
  const fingerprint = workspaceFingerprint(ROOT);
  const at = new Date().toISOString();
  const r = spawnSync(command, { shell: true, cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 24, env: cleanEnv() });
  const text = (r.stdout ?? "") + (r.stderr ?? "");
  return { command, exit: r.status ?? -1, ...summary(text), fingerprint, at, tail: text.trim().split("\n").slice(-4).join(" / ") };
};

// 同一份字节上跑过的同一条命令，不必再跑：那次的结果连同它站的那一版指纹都在账本里。
// 认它的只有一条——指纹一样。变了就照旧真跑，绝不拿旧数冒充新的。
const runCachePath = () => path.join(ROOT, ".deed", "tmp", "runs.json");
const readRunCache = () => {
  try {
    return JSON.parse(fs.readFileSync(runCachePath(), "utf8"));
  } catch {
    return {};
  }
};
const writeRunCache = (fingerprint, entry) => {
  try {
    fs.mkdirSync(path.dirname(runCachePath()), { recursive: true });
    const all = readRunCache();
    all[fingerprint] = entry;
    fs.writeFileSync(runCachePath(), JSON.stringify(all, null, 1) + "\n", "utf8");
  } catch {
    // 缓存写不进去不影响记账：它省的只是时间，不是事实。
  }
};
const cachedRun = (command, fingerprint) => {
  const one = readRunCache()[fingerprint];
  if (!one || one.command !== command) return null;
  return one;
};
const reusedRun = (events, command, fingerprint) => {
  for (let at = events.length - 1; at >= 0; at -= 1) {
    const one = events[at];
    if (one.k !== "task.done" || !one.run) continue;
    if (one.run.command !== command || !one.run.fingerprint) continue;
    if (one.run.fingerprint !== fingerprint) continue;
    return one.run;
  }
  return null;
};

// 交付记录里写着多少比多少，与 --run 采到的对不上就是抄来的数：比法与那句拒绝都在
// cli/submit-body.mjs 的 numbersRefusal 里——这里只负责在被拒时停下。

// 交回真跑过的那几条：账本里要留下「这条说法是怎么核的」，不然它只是话。
const runExpectations = (item) => {
  const list = expectLines(item.claim ?? "");
  const done = [];
  if (list.length > 5) fail(item.id + " 写了 " + list.length + " 条期望：一次交付最多核 5 条，多的写进下一次的交付记录");
  for (const one of list) {
    const r = spawnSync(one.command, { shell: true, cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 24, env: cleanEnv() });
    const text = (r.stdout ?? "") + (r.stderr ?? "");
    if (text.includes(one.want)) {
      done.push({ command: one.command, want: one.want });
      continue;
    }
    fail(
      item.id + " 的期望没跑出来：命令「" + one.command + "」要看到「" + one.want + "」，实际是「" +
        text.trim().split("\n").slice(0, 2).join(" / ").slice(0, 200) + "」",
    );
  }
  return done;
};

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
      for (const ev of evs) {
        if (ev.k === "goal.set") console.log("目的 · " + ev.s + " · " + ev.text);
        // 新条目落到哪一段由账本说得算，不是清单里写着哪一节算哪一段：说出来，别让人
        // 到下一次 deed plan 才发现它换了一节。
        if (ev.k === "task.add")
          console.log(
            "写进清单 · " + ev.id + " · " + (after.tasks.find((t) => t.id === ev.id)?.segment ?? "") + " · " + ev.title,
          );
        if (ev.k === "task.context") console.log("补依据 · " + ev.id);
        if (ev.k === "task.title") console.log("改标题 · " + ev.id + " · " + ev.title);
        if (ev.k === "task.criteria") console.log("改正标准 · " + ev.id + " · " + ev.why);
        if (ev.k === "task.done") console.log("交付 · " + ev.id + " · " + ev.evidence);
        if (ev.k === "task.undo") {
          const walked = after.tasks.find((t) => t.id === ev.id)?.revived?.some((one) => one.at === ev.at);
          console.log((walked ? "撤回放弃 · " : "撤回 · ") + ev.id + " · " + ev.why);
        }
        if (ev.k === "task.defer") console.log("延后 · " + ev.id + " · " + ev.why);
        if (ev.k === "task.drop") console.log("放弃 · " + ev.id + " · " + ev.why);
        if (ev.k === "task.carry")
          console.log("改到下一段 · " + ev.id + " · " + (after.tasks.find((t) => t.id === ev.id)?.segment ?? ""));
      }
      console.log("记账 " + evs.length + " 条 · 清单 " + rel(ROOT, file));
      const step = nextAction(doc, doc.config);
      console.log("  下一步 · " + step.who + " · " + step.what + "：" + step.text);
      console.log("  " + step.command);
    });
};
