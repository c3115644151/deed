// task：条目的写操作。命令面是主入口，`tasks.md` 是同步出来的视图（第 60 版起）。
//
// 为什么要有它：从前条目只能靠「手改清单 + submit 一次记账」写进去——那要求读者先学会一份
// 文件格式（方框、标准：、交付：、## 段、来自：），而 agent 的强项不是记格式，是敲命令。
// 视图仍然保留（人要看全文、脚本要按行改），所以两条路都成立，但只有这一条是**入口**：
//   deed task add "标题" --criteria '期望：npm test => 129 pass' [--background "…"] [--from 第 3 轮]
//   deed task done T3 --claim "跑了什么、结果几比几" [--run "…"] [--expect-exit 0]
//   deed task criteria T3 --criteria "…" --why "为什么改"（标题同理：task title）
//   deed task reorder T3 1（同段里的先后；也可 --before T5）
//   deed task show T3（只读：状态、标准、领走、交付、下一步；--json 给机器读）
//   deed task undo T3 --why "为什么撤回"   /   deed task defer T3 --why "…"   /   deed task drop T3 --why "…"
// 它们落的是同一批事件（task.add / task.done / task.undo …），记完立刻按账本重画清单：
// 手改清单仍然可以，但改完那一次 submit 只是把文件与账本对齐——不再是唯一的写法。
import fs from "node:fs";

import { taskOf } from "../../core/facts/task.mjs";
import { lastCheckpoint, startOf } from "../../core/facts/checkpoint.mjs";
import { sessionById } from "../../core/mechanisms/executors/session.mjs";
import { draft as planDraft, parse as parsePlan } from "../../core/mechanisms/executors/plan.mjs";
import { takingSegment } from "../../core/policy/segment.mjs";
import { tasksIn } from "../../core/policy/task.mjs";
import { snap, rangeOf } from "../submit/checkpoint.mjs";
import { observeRun } from "../submit/observed.mjs";
import { runFileChecks, sayRun } from "../submit/run.mjs";
import { runGate } from "../submit/gate.mjs";
import { ROOT, fail, load, parse, guard, targetSession, transact } from "../session.mjs";
import { ensureSessionDirs, planOf, tasksOf } from "../../lib/session-dir.mjs";

// 记完之后按账本重画清单：文件是视图，这里保证它与账本同一刻。
const redraw = (one) => {
  ensureSessionDirs(ROOT, one);
  fs.writeFileSync(tasksOf(ROOT, one), planDraft(one) + "\n", "utf8");
};

// 新条目的段落由 core 判（同 submit：还在接收交付的那一段，或者新开一段）。
const openFor = (doc, one) => {
  const taking = takingSegment(one);
  if (taking) return taking.id;
  const open = one.segments.filter((seg) => seg.closedAt == null);
  if (open.length > 0) return open[open.length - 1].id;
  // 一段都没有：这一条就是第一段（与 submit 开段同一个规则：段号在记账那一刻由账本发）。
  return null;
};

export default function task(argv) {
  const { flags, words } = parse(argv, "task");
  const what = String(words[0] ?? "").trim();
  // 只读那两条不走「先写后重画」那条路：它们往账本里一个字节都不写。
  guard(() => {
    const { doc: before } = load();
    const one = targetSession(before, flags);
    if (!one) fail("这个工作区还没有聚焦的档案：deed open --goal \"…\" 开一份");
    if (!what) fail("要指定做什么：deed task add / done / undo / defer / drop / criteria / title / reorder / show");

    if (what === "add") {
      const title = String(words[1] ?? "").trim();
      const criteria = String(flags.criteria ?? "").trim();
      if (!title) fail("条目要有标题：deed task add \"要消掉的那个现象\" --criteria '期望：…'");
      if (!criteria) fail("条目要有标准：--criteria '期望：npm test => 129 pass'（或 看：\"…\"）；没有标准就不算一件事");
      // 起点与 submit 一样：上一个检查点。开工前盘上已经改好、还没落到谁名下的东西，由这一条认领。
      const shot = snap(ROOT, one, "deed task add", before.project ?? null);
      const from = lastCheckpoint(one) ?? shot.parent ?? null;
      const segment = openFor(before, one);
      const { doc: after } = transact(flags, (doc) => {
        const now = targetSession(doc, flags);
        const id = "T" + (Number(now.tasks.reduce((max, t) => Math.max(max, Number(String(t.id).slice(1))), 0)) + 1);
        return {
            k: "task.add",
            s: now.id,
            id,
            title,
            criteria,
            files: [],
            ...(from ? { ck: { sha: shot.sha, from } } : { ck: { sha: shot.sha } }),
            source: flags.from ? String(flags.from) : null,
            ...(flags.background ? { background: String(flags.background) } : {}),
            ...(segment ? { segment } : {}),
        };
      });
      const home = sessionById(after, one.id);
      redraw(home);
      const added = home.tasks.at(-1);
      console.log("条目 · " + added.id + " · " + added.title + " · " + added.segment);
      console.log("  标准 · " + added.criteria);
    } else if (what === "done") {
      const id = String(words[1] ?? "").trim();
      const claim = String(flags.claim ?? "").trim();
      if (!id) fail("要指定哪一条：deed task done T3 --claim \"跑了什么、结果几比几\"");
      if (!claim) fail("交付要写一句 交付：跑了什么、结果几比几（--claim \"…\"）");
      const target = taskOf(one, id);
      const worker = String(flags.worker ?? process.env.DEED_WORKER ?? "").trim() || null;
      // 拒绝要给出下一步（DESIGN §22 第四条）：被领走时，能交的那条命令照抄就能用。
      if (target.claim && worker && target.claim.worker !== worker)
        fail("条目 " + id + " 由 " + target.claim.worker + " 领走：交付要由他来做（deed deliver " + id + " --worker " + target.claim.worker + " --claim \"…\"）");
      const checked = runFileChecks({ id, criteria: target.criteria });
      const command = flags.run === undefined ? null : String(flags.run);
      const expectExit = flags["expect-exit"] === undefined ? 0 : Number(flags["expect-exit"]);
      if (!Number.isInteger(expectExit) || expectExit < 0 || expectExit > 255) fail("--expect-exit 要写成 0–255 的整数");
      const { observed } = observeRun({ root: ROOT, past: before.events ?? [], command, expectExit });
      runGate(observed, expectExit);
      const shot = snap(ROOT, one, "deed task done " + id, before.project ?? null);
      const range = rangeOf(ROOT, target, shot.sha);
      const changed = (range.paths ?? []).filter((path) => !/\.deed(\/|$)/u.test(path));
      // 两个条目的区间会重叠（后一条从「上一条的起点」量起），所以同一份改动会同时出现在两条里。
      // 这条的改动如果整批已经被同段的别的条目、并且是在我开工之后交付过，就要说清——
      // 否则读的人以为两条各改了一遍。开工之前的那些交付不算：那是历史，我后来又改了同一批文件。
      // 「我开工之后」用时刻判：条目自己的 createdAt。比我早的交付是历史——它们也交过同一批文件，
      // 但那是我接手之前的事，我现在又改了，就该算我的。
      const since = target.createdAt ? String(target.createdAt) : null;
      const taken = new Set(
        (one.tasks ?? [])
          .filter((other) => other.id !== id)
          .flatMap((other) =>
            (other.evidence ?? [])
              .filter((ev) => !since || String(ev.at ?? "") > since)
              .flatMap((ev) => ev.changed ?? []),
          ),
      );
      const everyElsewhere = changed.length > 0 && changed.every((path) => taken.has(path));
      const { doc: after } = transact(flags, (doc) => {
        const now = targetSession(doc, flags);
        return {
            k: "task.done",
            s: now.id,
            id,
            evidence: claim,
            by: worker ?? "agent",
            ...(worker ? { owner: worker } : {}),
            ...(observed
              ? {
                  run: {
                    command: observed.command,
                    exit: observed.exit,
                    // 形状是「要么一个数，要么 null」：没有条数时写 null，不能省略这个键——
                    // 省略之后校验读到的是 undefined，交付会被自己的校验拒掉。
                    tests: observed.tests ?? null,
                    pass: observed.pass ?? null,
                    fail: observed.fail ?? null,
                    ...(Number(observed.expectExit ?? 0) !== 0 ? { expectExit: observed.expectExit } : {}),
                    ...(observed.fingerprint ? { fingerprint: observed.fingerprint } : {}),
                    at: observed.at,
                  },
                }
              : {}),
            files: changed.map((path) => ({ path })),
            changed,
            ...(checked.length > 0 ? { checked } : {}),
            ck: { sha: shot.sha, ...range },
        };
      });
      const home = sessionById(after, one.id);
      redraw(home);
      console.log(
        "交付 · " +
          id +
          " · " +
          (changed.length === 0
            ? "没有改动字节"
            : everyElsewhere
              ? "这批改动已经被同段的别的条目交付过（这条没有自己的改动）"
              : changed.length > 5
                ? "改了 " + changed.length + " 个文件（deed diff " + id + " 看逐行）"
                : changed.join("、") + "（deed diff " + id + " 看逐行）"),
      );
      sayRun(observed, { reused: false });

    } else if (what === "undo" || what === "defer" || what === "drop") {
      const id = String(words[1] ?? "").trim();
      const why = String(flags.why ?? "").trim();
      if (!id) fail("要指定哪一条：deed task " + what + " T3 --why \"为什么\"");
      if (!why) fail("这一条要写一行 理由：--why \"为什么\"");
      const kind = what === "undo" ? "task.undo" : what === "defer" ? "task.defer" : "task.drop";
      const { doc: after } = transact(flags, (doc) => {
        const now = targetSession(doc, flags);
        return { k: kind, s: now.id, id, why };
      });
      const home = sessionById(after, one.id);
      redraw(home);
      console.log((what === "undo" ? "撤回" : what === "defer" ? "延后" : "放弃") + " · " + id + " · " + why);
    } else if (what === "reorder") {
      const id = String(words[1] ?? "").trim();
      if (!id) fail("要指定哪一条：deed task reorder T3 1（排到第 1 位），或 deed task reorder T3 --before T5");
      const before = String(flags.before ?? "").trim();
      const want = before ? null : Number.parseInt(String(words[2] ?? "").trim(), 10);
      if (!before && !Number.isInteger(want)) fail("排到第几位要写一个整数：deed task reorder T3 1（第 1 位），或 --before T5（排到 T5 前面）");
      if (before === id) fail("排到自己前面就不必了：--before 要给另一条");
      // 先后只在同一段里说：跨段的先后由段位决定（谁在接收交付），不由这个数决定。
      const here = one.tasks.filter((task) => task.segment === taskOf(one, id).segment);
      const settled = (task) => task.status === "done" || task.status === "accepted";
      const open = here.filter((task) => !settled(task) && task.status !== "dropped");
      let order;
      if (before) {
        const anchor = open.find((task) => task.id === before);
        if (!anchor) fail("同一段里没有还没做的 " + before + "：能排到它前面的有 " + (open.map((task) => task.id).join("、") || "（一条都没有）"));
        const rest = open.filter((task) => task.id !== id);
        order = rest.findIndex((task) => task.id === before) + 1;
      } else {
        if (want < 1 || want > open.length)
          fail("这一段的先后是 1 到 " + open.length + "：deed task reorder " + id + " 1 ～ " + open.length);
        order = want;
      }
      const { doc: after } = transact(flags, (doc) => {
        const now = targetSession(doc, flags);
        return { k: "task.order", s: now.id, id, order };
      });
      const home = sessionById(after, one.id);
      redraw(home);
      console.log("先后 · " + id + " · 第 " + order + " 位：" + tasksIn(home, { id: taskOf(home, id).segment }).filter((task) => task.status !== "done" && task.status !== "accepted" && task.status !== "dropped").map((task) => task.id).join(" → "));
    } else if (what === "show" || (what === "list" && !words[1])) {
      // 只读：不写账本，也不重画清单。给的是这一条（或这一段）此刻的事实与它的下一步。
      const id = String(words[1] ?? "").trim();
      const tasks = tasksIn(one, id ? null : takingSegment(one) ?? one.segments.at(-1) ?? null);
      const want = id ? tasks.filter((task) => task.id === id) : tasks;
      if (want.length === 0)
        fail(id ? "这一段里没有 " + id + "：有的是 " + (tasks.map((task) => task.id).join("、") || "（一条都没有）") : "这一段还没有条目：deed task add \"标题\" --criteria '期望：…'");
      for (const task of want) {
        const proof = task.evidence?.at(-1) ?? null;
        console.log(task.id + " · " + task.title + " · " + task.status + " · " + task.segment);
        console.log("  标准 · " + task.criteria);
        if (task.claim) console.log("  领走 · " + task.claim.worker + " · " + (task.claim.paths ?? []).join("、"));
        if (proof) console.log("  交付 · " + proof.claim + (proof.run ? " · 运行 " + proof.run.command + " 退出 " + proof.run.exit : ""));
        if (task.deferredWhy) console.log("  延后 · " + task.deferredWhy);
        if (task.status === "deferred") console.log("  下一步 · 这一次做掉：deed task done " + task.id + " --claim \"…\"；确定不做：deed task drop " + task.id + " --why \"为什么\"");
        if (task.status === "todo") console.log("  下一步 · 交付：deed task done " + task.id + " --claim \"跑了什么、结果几比几\"");
      }
      if (flags.json) console.log(JSON.stringify(want.map((task) => ({ id: task.id, title: task.title, status: task.status, segment: task.segment, criteria: task.criteria, claim: task.claim ?? null }))));
    } else if (what === "criteria" || what === "title") {
      const id = String(words[1] ?? "").trim();
      const why = String(flags.why ?? "").trim();
      if (!id) fail("要指定哪一条：deed task " + what + " T3 --" + what + " \"…\" --why \"为什么改\"");
      if (!why) fail("改一条已经写下的东西要写理由：--why \"为什么改\"");
      const text = String(flags[what] ?? "").trim();
      if (!text) fail("--" + what + " 后面要写新的那一句");
      const kind = what === "criteria" ? "task.criteria" : "task.title";
      const { doc: after } = transact(flags, (doc) => {
        const now = targetSession(doc, flags);
        return { k: kind, s: now.id, id, [what]: text, why };
      });
      const home = sessionById(after, one.id);
      redraw(home);
      console.log((what === "criteria" ? "标准" : "标题") + " · " + id + " · " + text);
    } else {
      fail(
        [
          '没有这个动作：task ' + what,
          ' —— 能用的是 add / done / undo / defer / drop / criteria / title / reorder / show。照这样写：deed task add ',
          '"标题" --criteria "期望：npm test => 12 pass"',
        ].join(''),
      );
    }
  });
}
