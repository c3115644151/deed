// delegate: 把当前接收交付的那一段里的几条活交给一个 worker。
// 任务包是条目子集，不是段；它只绑定一个段，不能跨段、不能替段决定验收。
// 只读清单/账本；--prompt 打印任务包，--spawn 把任务包放进适配器的队列。
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { currentSession, goalOf, nameOf, sessionById, statusOf } from "../../core/mechanisms/executors/session.mjs";
import { takingSegment } from "../../core/policy/segment.mjs";
import { notYet } from "../../core/policy/gate/queued.mjs";
import { split } from "../session/look.mjs";
import { guard, load, parse, ROOT, fail } from "../session.mjs";

const rowOf = (session, task) => ({
  id: task.id,
  session: session.id,
  segment: task.segment,
  title: task.title,
  criteria: task.criteria,
  status: task.status,
  claim: task.claim ? { worker: task.claim.worker, paths: task.claim.paths } : null,
});

const promptOf = (session, segment, rows, worker) => [
  "你是 deed 的 worker。工作区 · " + ROOT,
  "档案 · " + session.id + (nameOf(session) === session.id ? "" : " · " + nameOf(session)) + (goalOf(session) ? " · 目标 · " + goalOf(session) : " · 目标还没写"),
  "段 · " + segment + " · 这是当前接收交付的那一段",
  "worker · " + worker + "（这一份档案只有一份；不要 deed open，不要另开会话）",
  "先运行 · deed state --session " + session.id + " --json",
  "",
  "只领这 " + rows.length + " 条：" + rows.map((one) => one.id).join("、"),
  "每一条都先领、再做、再交；不要动 tasks.md，不要 deed submit，不要替别的 worker 交付。",
  ...rows.flatMap((one) => [
    "",
    "## " + one.id + " · " + one.title,
    "段 · " + one.segment + " · 标准 · " + one.criteria,
    "领 · deed claim " + one.id + " --session " + session.id + " --worker " + worker + " --paths \"写你实际会碰的路径，逗号分隔\"",
    "做 · 只改你领的路径；碰了范围外的文件，交付会被拒",
    "交 · deed deliver " + one.id + " --session " + session.id + " --worker " + worker + " --claim \"跑了什么、结果几比几\"",
  ]),
  "",
  "卡住就停下，把原因留在交付记录里；不要替人签收，也不要改别人的条目。",
].join("\n");

export default function delegate(argv) {
  const { flags } = parse(argv, "delegate");
  guard(() => {
    const { doc } = load();
    // 单人推进的工作区不派活：一个人没有第二份上下文可以交出去。要派，先把它改成 team。
    if (doc.config?.team === "solo")
      fail('这个工作区设的是单人推进：deed settings team team --why "为什么" 可以改成多 agent');
    const wanted = flags.session === undefined ? null : String(flags.session);
    if (wanted && !sessionById(doc, wanted)) fail("账本里没有这份档案：" + wanted);
    const session = wanted ? sessionById(doc, wanted) : currentSession(doc);
    if (!session) fail("现在没有聚焦的档案：deed open 开一份，或 --session S01");
    const take = takingSegment(session);
    const ids = split(flags.task);
    const chosen = ids.length
      ? ids.map((id) => {
          const task = session.tasks.find((one) => one.id === id);
          if (!task) fail("账本里没有条目：" + id);
          return task;
        })
      : session.tasks.filter((one) => one.status === "todo" && !one.claim && take && one.segment === take.id);
    if (ids.length > 0) {
      if (!take) fail("现在没有接收交付的段：任务包只能绑定当前那一段；先 deed plan/submit 开一段");
      for (const task of chosen) {
        if (task.status !== "todo") fail("条目 " + task.id + " 不在未做状态（" + task.status + "）：不能派");
        if (task.claim) fail("条目 " + task.id + " 已经由 " + task.claim.worker + " 领走：不能再派");
        if (task.segment !== take.id) {
          const home = session.segments.find((one) => one.id === task.segment);
          fail(
            home && home.plannedAt !== null
              ? notYet(task.segment, take.id)
              : "条目 " + task.id + " 在段 " + task.segment + "，当前接收交付的是 " + take.id + "：任务包不能跨段",
          );
        }
      }
    }
    const rows = chosen.map((task) => rowOf(session, task));
    if (flags.spawn || flags.prompt) {
      if (!take) fail("现在没有接收交付的段：任务包只能绑定当前那一段");
      if (rows.length === 0) fail("这一段没有可派的活：先 deed plan/submit 写几条，或指定 --task T1");
      const worker = String(flags.worker ?? "").trim();
      if (!worker) fail("交给 worker 要写他是谁：--worker W1");
      const prompt = promptOf(session, take.id, rows, worker);
      if (flags.spawn) {
        const dir = path.join(ROOT, ".deed", "tmp", "delegate");
        fs.mkdirSync(dir, { recursive: true });
        const id = randomUUID();
        const safe = worker.replace(/[^A-Za-z0-9_-]/gu, "-").slice(0, 24) || "worker";
        const file = path.join(dir, session.id + "-" + safe + "-" + id.slice(0, 8) + ".json");
        fs.writeFileSync(file, JSON.stringify({ id, session: session.id, segment: take.id, worker, tasks: rows.map((one) => one.id), prompt, at: new Date().toISOString() }, null, 2) + "\n", "utf8");
        console.log("已交给适配器 · " + session.id + " · " + take.id + " · " + worker + " · " + path.relative(ROOT, file).split(path.sep).join("/"));
        return;
      }
      console.log(prompt);
      return;
    }
    if (flags.json) {
      console.log(JSON.stringify({ session: session.id, segment: take?.id ?? null, status: statusOf(session), tasks: rows }, null, 2));
      return;
    }
    console.log("协调 · " + session.id + (nameOf(session) === session.id ? "" : " · " + nameOf(session)) + " · " + statusOf(session));
    if (!take) {
      console.log("  没有接收交付的段：任务包只能绑定当前那一段");
      return;
    }
    console.log("  段 · " + take.id + " · 当前接收交付");
    for (const row of rows) {
      console.log(
        "  " + row.id + " · " + row.segment + " · " + row.status +
          " · " + row.title +
          (row.claim ? " · 已领 " + row.claim.worker + "（" + row.claim.paths.join("、") + "）" : ""),
      );
      console.log("    标准 · " + row.criteria);
    }
    if (rows.length === 0) console.log("  这一段没有未做的条目；已交付、已领或已放弃的只在账本里");
  });
}
