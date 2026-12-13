// board/pulse/model: 账本重放的投影，摆成脉冲仪表要的那一份形状。
//
// 这一层只做「摆放」：状态从 core/ 的问句取（下一步、闸、段状态、计数、体检），
// 账本读出来的事实原样放进面板要的字段里。没有哪一种字段是编的：账本里没有的，
// 就是 null 或空数组，页面那边显示「—」或空态，不补一个像真的值。
import fs from "node:fs";
import path from "node:path";
import { diagnose } from "../../core/checks/catalog.mjs";
import { lastResultOf } from "../../core/facts/task.mjs";
import { awaitingVerdict } from "../../core/facts/review.mjs";
import { activePhase, phasesOf } from "../../core/facts/roadmap.mjs";
import { fold } from "../../core/fold.mjs";
import { enabledOf } from "../../core/mechanisms/state.mjs";
import { checkProject } from "../../core/mechanisms/executors/checks.mjs";
import { currentSession, goalOf, nameOf, statusOf } from "../../core/mechanisms/executors/session.mjs";
import { signGate as signJudgement } from "../../core/mechanisms/executors/sign.mjs";
import { stageOf } from "../../core/policy/stage.mjs";
import { nextAction } from "../../core/policy/step.mjs";
import { countIn, tasksIn } from "../../core/policy/task.mjs";
import { projectSummary, projectId, readHub } from "../../lib/projects.mjs";
import { DEED_DIR, readEvents } from "../../lib/store.mjs";
import { treeOf } from "../../lib/tree.mjs";
import { currentVersion } from "../../lib/version.mjs";

const STATE_OF_STATUS = { active: "running", awaiting: "pending", archived: "archived", idle: "idle" };
// 段在页面上的四种样子：已关闭 / 正在审查 / 接收交付 / 排队。
// 「有结论可判」不是「正在审查」：没发清单就不说在审，所以它归到接收交付，缺口那一行会写清。
const SEGMENT_STAGE = { closed: "closed", judging: "reviewing", judgeable: "receiving", taking: "receiving", queued: "queued" };
const RESULT_KIND = { met: "met", unmet: "missed", unknown: "unclear", missed: "missed" };

const iso = (value) => (value instanceof Date ? value.toISOString() : value ?? null);
const zoneOffset = (zone) => {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset" }).formatToParts(new Date());
    const raw = parts.find((one) => one.type === "timeZoneName")?.value ?? "GMT";
    return raw.replace("GMT", "") || "+00:00";
  } catch {
    return "+00:00";
  }
};

// 账本文件扫一遍：每行落在哪个文件第几行，坏行是哪一条。重放用的是 readEvents，
// 行号只在这一层读得到——用它给账本表补上「文件:行」，不让那一列空着。
export function ledgerScan(root) {
  const dir = path.join(root, DEED_DIR, "ledger");
  const files = [];
  const list = (sub, pattern) => {
    try {
      for (const name of fs.readdirSync(path.join(dir, sub)).sort()) if (pattern.test(name)) files.push(path.join(dir, sub, name));
    } catch {
      /* 还没有这一层 */
    }
  };
  list("global", /^\d{4}-\d{2}\.jsonl$/u);
  list("", /^S[\w.-]+\.jsonl$/u);
  const rows = [];
  const bad = [];
  for (const full of files) {
    // 路径按人认的样子给：相对 .deed（ledger/global/2026-12.jsonl），前缀不重复。
    const file = path.relative(path.join(root, DEED_DIR), full).split(path.sep).join("/");
    const text = fs.readFileSync(full, "utf8");
    for (const [index, line] of text.split("\n").entries()) {
      if (!line.trim()) continue;
      const n = index + 1;
      let ev = null;
      try {
        ev = JSON.parse(line);
      } catch {
        bad.push({ file, n, line: line.slice(0, 220) });
        continue;
      }
      rows.push({ file, n, key: JSON.stringify(ev) });
    }
  }
  return { files: files.map((one) => path.relative(path.join(root, DEED_DIR), one).split(path.sep).join("/")), rows, bad };
}

// 事件 -> 它属于哪个对象：面板上每一行都要能点回原处，点不到就退回账本页。
function routeOf(projectId_, doc, ev) {
  const base = "#/p/" + projectId_;
  const session = ev.s ? doc.sessions.find((one) => one.id === ev.s) ?? null : null;
  const home = session ? base + "/s/" + session.id : base;
  if (ev.k === "sign") return home + "/sign";
  if (ev.k.startsWith("review")) {
    const id = ev.review ?? (session?.reviews ?? []).filter((one) => one.at === ev.at).at(-1)?.id ?? null;
    if (id) return home + "/review/" + id;
    return home + "?sec=accept";
  }
  if (ev.k.startsWith("task.") && ev.id && session) {
    const task = session.tasks.find((one) => one.id === ev.id) ?? null;
    if (task) return home + "/seg/" + task.segment + "/t/" + task.id;
  }
  if (session) return home;
  return base + "/ledger";
}

const ACT = {
  "session.open": (ev) => "开档 " + (ev.id ?? ev.s ?? ""),
  "session.close": (ev) => "结束一期",
  sign: (ev) => "签收 " + (ev.s ?? "") + (ev.via ? " · via:" + ev.via : ""),
  "task.claim": (ev) => (ev.by ?? "worker") + " 领取 " + (ev.id ?? ""),
  "task.release": (ev) => "释放 " + (ev.id ?? ""),
  "task.done": (ev) => (ev.by ?? "agent") + " 交付 " + (ev.id ?? ""),
  "task.undo": (ev) => "撤回 " + (ev.id ?? ""),
  "task.defer": (ev) => (ev.id ?? "") + " 延后",
  "task.drop": (ev) => (ev.id ?? "") + " 放弃",
  "task.add": (ev) => "加一条 " + (ev.id ?? ""),
  "review.brief": (ev) => "清单发出 " + (ev.segment ?? ""),
  "review.log": (ev) => "结论 " + (ev.verdict ?? "") + " · " + (ev.segment ?? ""),
  "review.withdraw": (ev) => "撤回清单 " + (ev.segment ?? ""),
  "review.rebut": (ev) => "解释 " + (ev.on ?? ""),
  "review.overturn": (ev) => "推翻 " + (ev.review ?? ""),
  "config.change": (ev) => "设置 " + (ev.key ?? ""),
  "roadmap.set": () => "整体计划落定",
  "phase.add": (ev) => "计划段 " + (ev.id ?? ""),
  "phase.change": (ev) => "计划段 " + (ev.id ?? ""),
};

const actOf = (ev) => (ACT[ev.k] ? ACT[ev.k](ev) : [ev.k, ev.id, ev.segment, ev.review].filter(Boolean).join(" · "));

function segmentOf(doc, session, segment, reviewFiles) {
  const stage = stageOf(session, segment, doc.config ?? null);
  const count = countIn(session, segment);
  const tasks = tasksIn(session, segment);
  const waiting = awaitingVerdict(session, segment);
  const review = (session.reviews ?? []).filter((one) => one.segment === segment.id).at(-1) ?? null;
  const gap = [];
  for (const task of tasks) {
    if (task.status === "todo") gap.push(task.id + " 未做" + (task.claim ? "（" + task.claim.worker + " 已领取）" : ""));
    else if (task.status === "deferred") gap.push(task.id + " 延后" + (task.deferredWhy ? "：" + task.deferredWhy : ""));
  }
  if (segment.closedAt === null) {
    if (waiting) gap.push("清单已发出，结论未落地");
    else if (stage === "judgeable") gap.push("没有未做的条目；审查可选，还没发清单");
    else if (count.total === 0) gap.push("这一段还没有条目");
  }
  return {
    id: segment.id,
    title: null,
    status: SEGMENT_STAGE[stage] ?? "queued",
    stage,
    openedAt: segment.openedAt ?? null,
    plannedAt: segment.plannedAt ?? null,
    closedAt: segment.closedAt ?? null,
    closedWhy: segment.closedAt === null
      ? null
      : segment.verdict === "pass"
        ? "审查通过" + (review ? " · " + review.id : "")
        : segment.verdict === "exempt"
          ? "免审关闭 · 这一段没有可判的字节"
          : "每项都有结果 · 账本自动关闭",
    review: review ? review.id : null,
    reviewPending: waiting,
    gap,
    counts: count,
    tasks: tasks.map((task) => taskOf(session, task, reviewFiles)),
  };
}

function taskOf(session, task, reviewFiles) {
  const last = lastResultOf(session, task.id);
  const deliveries = (task.evidence ?? []).map((proof) => ({
    by: proof.by ?? "",
    at: proof.at ?? "",
    words: proof.claim ?? "",
    changed: (proof.files ?? []).map((one) => (typeof one === "string" ? one : one.path)),
    ran: proof.run
      ? { cmd: proof.run.command ?? "", exit: proof.run.exit ?? null, tests: proof.run.tests === null || proof.run.tests === undefined ? "—" : proof.run.pass + "/" + proof.run.tests }
      : null,
    checkpoint: proof.ck?.sha ? String(proof.ck.sha).slice(0, 7) : "—",
    digest: proof.ck?.sha ? "sha256:" + String(proof.ck.sha).slice(0, 7) : null,
    rejected: false,
  }));
  const deferred = task.status === "deferred";
  const dropped = task.status === "dropped";
  return {
    id: task.id,
    title: task.title,
    criteria: task.criteria ?? "",
    source: task.source ?? "",
    background: task.background ?? "",
    status: task.status === "done" ? "delivered" : task.status === "todo" && task.claim ? "claimed" : task.status,
    claim: task.claim ? { worker: task.claim.worker, paths: task.claim.paths ?? [], at: task.claim.at ?? "" } : null,
    deliveries,
    verdict: last ? { review: last.review ?? "", kind: RESULT_KIND[last.verdict] ?? "unclear", note: last.note ?? "", at: last.at ?? "" } : null,
    returned: Boolean(last && last.verdict === "unmet" && task.status !== "dropped"),
    defer: deferred ? { why: task.deferredWhy ?? "", by: last?.by ?? "", at: last?.at ?? "", reopen: "—" } : null,
    drop: dropped ? { why: task.dropWhy ?? task.deferredWhy ?? "", by: last?.by ?? "", at: last?.at ?? "" } : null,
    next: null,
    reviewFiles,
  };
}

function reviewOf(session, review, brief) {
  return {
    id: review.id,
    seg: review.segment ?? null,
    by: review.by ?? "",
    at: review.at ?? "",
    state: review.verdict ?? "brief",
    verdict: review.verdict ?? null,
    checklist: brief?.brief ?? null,
    rolepack: brief?.guide ?? null,
    verdictFile: brief?.answer ?? null,
    sheet: null,
    results: (review.results ?? []).map((one) => ({ task: one.id, kind: RESULT_KIND[one.verdict] ?? "unclear", note: one.note ?? "" })),
    findings: (review.findings ?? []).map((one, i) => ({ id: "f" + (i + 1), text: typeof one === "string" ? one : one.text ?? "", kind: "note" })),
    returned: review.rework ?? [],
    skipWhy: review.verdict === "skip" ? review.what ?? "" : null,
    stale: null,
    supersededBy: review.supersededBy ?? null,
    voided: review.voidedAt ? { at: review.voidedAt, by: review.voidedBy ?? "", why: review.what ?? "" } : null,
  };
}

function talkOf(session) {
  const turns = (session.turns ?? []).map((one) => ({ at: one.at, by: "user", text: one.said ?? null, source: "turn", hash: one.said ? null : (one.hash ?? one.mid ?? null) }));
  const replies = (session.replies ?? []).map((one) => ({ at: one.at, by: "agent", text: one.text ?? null, source: "reply", hash: null }));
  return [...turns, ...replies]
    .sort((a, b) => String(a.at).localeCompare(String(b.at)))
    .map((one, i) => ({ round: i + 1, at: one.at, by: one.by, source: one.source, text: one.text, hash: one.hash ?? null }));
}

// 签收差什么：同一份判断来自 core/mechanisms/executors/sign，这里只把它摊成面板要的三格（段号、那句、去哪）。
// 问的是**这一份档案自己的**闸：从前这里拿 gatesOf（它只认当前聚焦的那一份）再叠一句
// 「不是当前这份就没有闸」，于是待签收的期在签收屏上印「还不能签收：0 项未完成」——
// 零项缺口却说不能按，人手里一个可验的点也没有。
function gateOf(projectId_, doc, session) {
  if (!session) return { open: false, why: "账本里没有这一期", blockers: [] };
  // 已经结束的一期不再有闸：签收记录在档案里，闸问的是还没签收的那一份。
  if (session.closedAt) return { open: false, why: "", blockers: [] };
  const gate = signJudgement(doc, session, doc.config ?? null);
  const blockers = (gate.blockers ?? []).map((text) => {
    const hit = /(S\d+\.\d+)/u.exec(text);
    const segment = hit ? hit[1] : null;
    return { seg: segment, text, route: segment ? "#/p/" + projectId_ + "/s/" + session.id + "/seg/" + segment : "#/p/" + projectId_ + "/s/" + session.id + "/sign" };
  });
  return { open: Boolean(gate.open), why: gate.why ?? "", blockers };
}

function dossierOf(projectId_, doc, session, step) {
  const current = currentSession(doc) === session;
  const status = statusOf(session);
  const segments = session.segments.map((one) => segmentOf(doc, session, one));
  const briefs = session.briefs ?? [];
  const reviews = (session.reviews ?? []).map((one) =>
    reviewOf(session, one, briefs.filter((b) => b.segment === one.segment).at(-1) ?? null),
  );
  const sign = session.sign
    ? { words: session.sign.words ?? "", by: session.sign.by ?? "", via: session.sign.via ?? "", at: session.sign.at ?? "", forced: Boolean(session.sign.forced), channel: session.sign.via === "panel" ? "面板" : session.sign.via ?? "" }
    : null;
  const next = session.closedAt
    ? { text: "已归档 · 可重新聚焦", short: "已归档", cmd: "deed session " + session.id }
    : current && step
      ? { text: step.text, short: step.what + (step.segment ? " · " + step.segment : ""), cmd: step.command ?? null }
      : null;
  // 这一期最后一次有事实的时刻：讨论、交付、签收各算一次。项目页按它排「最近动过」。
  const stamps = [
    ...(session.turns ?? []).map((one) => one.at),
    ...(session.replies ?? []).map((one) => one.at),
    ...session.tasks.flatMap((task) => (task.deliveries ?? []).map((one) => one.at)),
    session.closedAt,
  ].filter(Boolean).sort();
  return {
    id: session.id,
    name: nameOf(session),
    nameHistory: (session.names ?? []).map((one) => ({ at: one.at ?? null, text: one.text, by: one.by ?? null })),
    goal: goalOf(session),
    goalHistory: (session.goals ?? []).map((one) => ({ at: one.at ?? null, text: one.text, by: one.by ?? null })),
    phase: session.phase ?? null,
    owner: session.own ?? "—",
    state: STATE_OF_STATUS[status] ?? "active",
    focus: current,
    openedAt: session.openedAt ?? null,
    closedAt: session.closedAt ?? null,
    lastActivity: stamps.at(-1) ?? session.openedAt ?? null,
    sign,
    docs: null,
    talk: talkOf(session),
    segments,
    reviews,
    next,
    gate: gateOf(projectId_, doc, session),
  };
}

function claimsOf(doc, projectId_) {
  const out = [];
  for (const session of doc.sessions) {
    for (const task of session.tasks) {
      if (!task.claim) continue;
      out.push({ task: task.id, dossier: session.id, seg: task.segment, worker: task.claim.worker, paths: task.claim.paths ?? [], at: task.claim.at ?? "", stale: false, route: "#/p/" + projectId_ + "/s/" + session.id + "/seg/" + task.segment + "/t/" + task.id });
    }
  }
  return out;
}

function healthOf(doc, tree, ledger) {
  if (!doc) return [{ group: "自检", tone: "bad", items: [{ text: ledger.why ?? "账本读不动", route: "#/" }] }];
  const rows = checkProject(doc, tree, ledger);
  const tone = { invariant: "bad", boundary: "warn", governance: "note", self: "warn" };
  return diagnose(rows)
    .filter((group) => group.checks.length > 0)
    .map((group) => ({
      group: group.title,
      tone: tone[group.id] ?? "note",
      items: group.checks.map((one) => ({ text: one.title + " · " + (one.detail ?? ""), route: "#/" })),
    }));
}

function phaseRows(doc) {
  // 没有整体计划是正常状态（DESIGN §20：旧账本 roadmap: null，旧行为照旧），
  // 不是「读不动」。空表让页面说「这里没有它的整体计划」；null 会被当成坏账本。
  if (!doc.roadmap) return [];
  return phasesOf(doc.roadmap).map((phase) => ({
    id: phase.id,
    title: phase.title ?? null,
    state: phase.status === "done" ? "done" : phase.status === "active" ? "active" : "todo",
    dependsOn: phase.dependsOn ?? [],
    dossiers: doc.sessions.filter((one) => one.phase === phase.id).map((one) => one.id),
    note: null,
  }));
}

function eventsOfRows(root, events, doc, projectId_) {
  const scan = ledgerScan(root);
  const queues = new Map();
  for (const row of scan.rows) {
    if (!queues.has(row.key)) queues.set(row.key, []);
    queues.get(row.key).push(row);
  }
  return (events ?? []).map((ev) => {
    const key = JSON.stringify(ev);
    const row = (queues.get(key) ?? []).shift() ?? null;
    return {
      n: row?.n ?? null,
      file: row?.file ?? null,
      at: ev.at,
      k: ev.k,
      s: ev.s ?? null,
      by: ev.by ?? null,
      v: ev.v ?? null,
      w: ev.w ?? null,
      act: actOf(ev),
      route: routeOf(projectId_, doc, ev),
      demo: false,
    };
  });
}

function ledgerOf(root, doc, events) {
  const scan = ledgerScan(root);
  const files = scan.files;
  const month = files.filter((one) => one.startsWith("ledger/global/")).at(-1) ?? files.at(-1) ?? null;
  return {
    file: month,
    files,
    lines: scan.rows.length + scan.bad.length,
    replayed: events.length,
    bad: scan.bad.map((one) => ({
      file: one.file,
      n: one.n,
      error: "这一行不是合法事件：账本坏了要人来看",
      excerpt: one.line,
      fix: "把这行移到账本外（quarantine/）后重放：deed check --ledger",
    })),
    ahead: false,
    aheadNote: "程序 v" + currentVersion(),
  };
}

function projectOf(root, doc, events, { projectId_, name, tree, broken }) {
  const current = doc ? currentSession(doc) : null;
  const status = current ? statusOf(current) : "idle";
  const step = doc ? nextAction(doc, doc.config ?? null) : null;
  const ledger = ledgerOf(root, doc, events);
  const rows = eventsOfRows(root, events, doc, projectId_);
  return {
    id: projectId_,
    name: name ?? path.basename(root),
    root,
    state: broken ? "broken" : STATE_OF_STATUS[status] ?? "idle",
    stateLabel: null,
    stateNote: broken ? "账本读不动 · 事实停在最后一次能读通的位置" : doc.sessions.length ? "账本 " + events.length + " 条 · " + doc.sessions.length + " 份档案" : "还没有在推进的一期",
    registeredAt: null,
    lastActivity: rows.at(-1)?.at ?? null,
    goal: doc?.roadmap?.goal?.text ?? null,
    activePhase: doc?.roadmap ? activePhase(doc.roadmap)?.id ?? null : null,
    phases: doc ? phaseRows(doc) : null,
    declaration: doc?.project
      ? { shape: doc.project.shape ?? null, background: doc.project.background ?? null, layers: doc.project.layers ?? [], extras: doc.project.extras ?? [], areas: doc.project.areas ?? [] }
      : null,
    hooks: { status: "unknown", adapter: null, note: "钩子的连接状态由宿主报，账本里读不到", at: null },
    mechanisms: [...enabledOf(doc)].map((id) => ({ id, state: "on", version: null, depends: [] })),
    // 这个工作区允许谁签收：面板那句话跟着它走，页面不另立一份判断。
    signBy: doc?.config?.sign === "agent" ? "agent" : "user",
    team: doc?.config?.team === "solo" ? "solo" : "team",
    ledger,
    health: healthOf(doc, tree, broken ? { ok: false, why: broken } : { ok: true }),
    dossiers: doc ? doc.sessions.map((session) => dossierOf(projectId_, doc, session, session === current ? step : null)) : [],
    claims: doc ? claimsOf(doc, projectId_) : [],
    packages: [],
    events: rows,
    partial: false,
  };
}

// 登记表里的别的项目：这里只有入口与状态（和 hub 一样），完整事实在它自己的面板里。
function partialOf(entry) {
  const summary = projectSummary(entry);
  return {
    id: entry.id,
    name: summary.name,
    root: summary.root,
    state: summary.missing ? "missing" : summary.status === "broken" ? "broken" : STATE_OF_STATUS[summary.status] ?? "idle",
    stateLabel: null,
    stateNote: summary.missing ? "目录不在 · 登记仍在" : summary.status === "broken" ? "账本读不动" : summary.session ? "当前 " + summary.session : "没有在推进的一期",
    registeredAt: null,
    lastActivity: summary.lastEvent ?? null,
    goal: null,
    activePhase: null,
    phases: null,
    declaration: null,
    hooks: null,
    mechanisms: [],
    ledger: null,
    health: [],
    dossiers: [],
    claims: [],
    packages: [],
    events: [],
    partial: true,
    error: summary.error ?? null,
    missing: summary.missing
      ? {
          at: summary.lastEvent ?? null,
          error: "目录不在，或者那里没有 .deed/config.json",
          lastKnown: null,
          registry: "hub.json",
          fixes: [
            { text: "恢复目录后重新登记：", cmd: "deed projects add \"" + summary.root + "\"" },
            { text: "不再维护就从登记表移除（不删盘上的东西）：", cmd: "deed projects remove " + entry.id },
          ],
        }
      : null,
  };
}

export function modelOf(root, options = {}) {
  const abs = path.resolve(root);
  const zone = options.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC";
  const hub = options.hub ?? readHub();
  const connected = fs.existsSync(path.join(abs, DEED_DIR, "config.json"));
  const base = {
    zone,
    zoneOffset: zoneOffset(zone),
    generatedAt: new Date().toISOString(),
    instrument: { name: "DEED", model: "PULSE INSTRUMENT", build: "board /pulse" },
    priority: { title: "", items: [] },
    projects: [],
    detached: { path: null, note: null, cmd: null },
  };
  if (!connected) {
    return {
      ...base,
      projects: [],
      detached: {
        path: abs,
        note: "这个目录里没有 .deed：没有账本就没有状态可读。",
        cmd: "deed init",
      },
    };
  }
  let doc = null;
  let events = [];
  let broken = null;
  try {
    events = readEvents(abs);
    doc = fold(events);
  } catch (error) {
    broken = String(error?.message ?? error);
  }
  const tree = options.tree ?? treeOf(abs);
  const id = projectId(abs);
  const self = projectOf(abs, doc, events, { projectId_: id, name: options.name ?? path.basename(abs), tree, broken });
  const others = hub.projects.filter((one) => path.resolve(one.root) !== abs).map(partialOf);
  const projects = [self, ...others];
  const pending = projects.reduce((sum, one) => sum + (one.dossiers ?? []).filter((two) => two.state === "pending").length, 0);
  base.projects = projects;
  // 需要人：待签收、签收挡着的那几项、路径交叠。三条都从真实事实数出来。
  const items = [];
  for (const one of self.dossiers ?? []) {
    if (one.state === "pending") items.push({ text: one.id + " · 等你签收", route: "#/p/" + id + "/s/" + one.id + "/sign", tone: "sign" });
    else if (one.state === "active" && one.gate.blockers.length > 0)
      items.push({ text: one.id + " · " + one.gate.blockers.length + " 项未完成，签收还不能按", route: "#/p/" + id + "/s/" + one.id + "/sign", tone: "block" });
  }
  base.priority = {
    title: items.length ? "需要人 · " + items.length + " 项" : "没有需要你的动作",
    items,
  };
  return base;
}
