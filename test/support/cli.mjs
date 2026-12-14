import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { launchSync, launch } from "../../lib/proc.mjs";
import { createHash } from "node:crypto";
import net from "node:net";
import { workspace } from "./lib.mjs";
import { readEvents } from "../../lib/store.mjs";
import { fold } from "../../core/fold.mjs";
import { EVENT_VERSION, validateEvent } from "../../core/events/index.mjs";
import { panelRecord, buildNow, watchedFiles } from "../../lib/panel.mjs";
import { applyGate } from "../../board/gates.mjs";
import { gatesOf } from "../../core/policy/gates.mjs";

export const CLI = path.join(import.meta.dirname, "..", "..", "cli", "deed.mjs");
// 面板默认关掉：每条命令都去拉一个后台服务，测试就成了端口和进程的集合。
export const OFF = { ...process.env, DEED_NO_PANEL: "1" };
// say 只有一个入口：宿主的钩子。用例不模拟"agent 替人记话"那条路——给每句配一个消息号，
// 与钩子交来的一模一样；同一句交两次（同号）照样只记一次。
let mids = 0;
export const mid = () => "dsh:test:" + process.pid + ":" + ++mids;
export const deed = (cwd, ...args) => {
  const withHook =
    args[0] === "say" && !args.includes("--from") ? ["say", "--from", mid(), ...args.slice(1)] : args;
  return launchSync(process.execPath, [CLI, ...withHook], { cwd, encoding: "utf8", env: OFF });
};
// 开工：init 接上工作区，再 open --goal 开一份档案并定目标。两件事两笔账：
// init 只接钩子；开档案与「目标」各有各的动词，命令面不替系统补记轮次。
export const deedEnv = (env, cwd, ...args) => launchSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", env: { ...OFF, ...env } });
export const boot = (cwd, text, ...rest) => {
  const one = deed(cwd, "init", ...rest);
  if (one.status !== 0) return one;
  return deed(cwd, "open", "--goal", text);
};
export const later = (cwd, ...args) =>
  new Promise((resolve) => {
    const child = launch(process.execPath, [CLI, ...args], { cwd, env: OFF });
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("close", (status) => resolve({ status, stdout: out, stderr: err }));
  });
// 面板上的那几格：用例走同一个入口，只是不经过 HTTP。
export const gate = (cwd, action) => {
  try {
    const result = applyGate(cwd, action);
    const lines = [result.said, ...(result.notes ?? [])].filter(Boolean).join("\n");
    return { status: 0, stdout: lines + "\n", stderr: "", ev: result.ev };
  } catch (error) {
    return { status: 1, stdout: "", stderr: String(error.message ?? error), ev: null };
  }
};
// 出清单也一样：只在面板上按。用例走同一个入口（只是不经过 HTTP）。
export const startReview = (cwd, segment) => gate(cwd, { action: "review-start", segment });
// 期审这一层撤掉了（D58）：想在账本里凑出「好几段」的用例自己补段，不再有人审它们。
export const moreSegments = (cwd, n = 3) => {
  const doc = fold(readEvents(cwd));
  const have = doc.sessions.at(-1).segments.length;
  for (let k = have; k < n; k += 1) {
    addTask(cwd, "第" + (k + 1) + "段的事", "能跑");
    fs.mkdirSync(path.join(cwd, "src"), { recursive: true });
    fs.writeFileSync(path.join(cwd, "src", "s" + k + ".txt"), "x" + k + String.fromCharCode(10));
    const id = fold(readEvents(cwd)).sessions.at(-1).tasks.at(-1).id;
    deliverTask(cwd, id, "写完了", { file: "src/s" + k + ".txt" });
  }
};
// 判决退场了（§17.3）：段由活自己关，不再有人要按那一下。
// 这个助手留着只是为了让一批旧用例还能读到出口；它什么也不做。
export const judgeAll = () => 0;
// 还按旧名字直接按那一下的用例，走的是真入口——它现在会拒绝，并说清退场了。
export const judgeHere = (cwd, segment) => gate(cwd, { action: "judgement", segment });
export const signHere = (cwd, words, extra = {}) => gate(cwd, { action: "sign", words, ...extra });
// 期审要求每一段都有结局：判决是那一步之前的事。
export const judged = (cwd, ...args) => {
  judgeAll(cwd);
  return deed(cwd, ...args);
};
// 结论文件：系统出清单时一起写的那一份 <段>-<时间戳>-answer.md。
export const answerPath = (cwd, segment) => {
  // 按账本取，不按目录序：同一秒出两份清单时目录序会把 -2-answer.md 排在 -answer.md 前面，
  // 那样改的是上一份已经答过的文件（而 --submit 读的是等结论的那一份）。
  const session = fold(readEvents(cwd)).sessions.at(-1);
  const handed = session.briefs
    .filter((one) => one.scope === "segment" && one.segment === segment && one.answeredBy === null)
    .at(-1);
  if (!handed?.answer) throw new Error("这一段没有等结论的清单：" + segment);
  return path.join(cwd, handed.answer);
};
// 填结论：verdict 写「通过 / 不通过 / 跳过」，rows 是 [{id, verdict: met|unmet|unknown, note}]，
// extra 是补充那几行，why 是为什么。写完调 --submit。
export const answer = (cwd, segment, { verdict = "通过", rows = [], extra = [], why = "", as = null } = {}) => {
  const file = answerPath(cwd, segment);
  const lines = fs.readFileSync(file, "utf8").split("\n");
  const said = lines.map((line) => (line.startsWith("结论：") ? "结论：" + verdict : line));
  const judged = new Map(rows.map((one) => [one.id, one]));
  const filled = [];
  let zone = null;
  for (const line of said) {
    if (line.startsWith("## ")) zone = line.slice(3).trim();
    const hit = zone === "每条的判定" && /^- (T\d+) /u.exec(line);
    if (hit && judged.has(hit[1])) {
      const one = judged.get(hit[1]);
      const body = line.replace(/\s+(?:达成|没达成\s*[：:].*|看不出\s*[：:].*)$/u, "").trimEnd();
      filled.push(body + (one.verdict === "met" ? " 达成" : one.verdict === "unmet" ? " 没达成：" + (one.note ?? "没做到") : " 看不出：" + (one.note ?? "缺一份能核的交付")));
      continue;
    }
    filled.push(line);
  }
  if (extra.length > 0) {
    const at = filled.findIndex((line) => line.trim() === "## 补充");
    filled.splice(at + 2, 0, ...extra.map((one) => "- " + one));
  }
  if (why) {
    const at = filled.findIndex((line) => line.trim() === "## 为什么");
    filled.splice(at + 2, 0, why);
  }
  fs.writeFileSync(file, filled.join("\n"), "utf8");
  // --as：结论文件由一个人写、记账由另一个人做时，账本上记后者。
  const out = deed(cwd, "review", "--segment", segment, "--submit", ...(as ? ["--as", as] : []));
  return out;
};

export const kinds = (cwd) => readEvents(cwd).map((one) => one.k);

// 焦点档案与它的三个目录：从全局账本的最后一条 session.open / focus 读出来，
// 不去猜目录序——档案名一改，目录名就变了，按名字排序是靠不住的。
export const focusedId = (cwd) => {
  const dir = path.join(cwd, ".deed", "ledger", "global");
  let id = null;
  try {
    for (const name of fs.readdirSync(dir).sort())
      for (const line of fs.readFileSync(path.join(dir, name), "utf8").split("\n")) {
        if (!line.trim()) continue;
        const ev = JSON.parse(line);
        if (ev.k === "session.open" || ev.k === "focus") id = ev.id;
      }
  } catch {
    id = null;
  }
  return id;
};
export const sessionDir = (cwd, id = focusedId(cwd)) => {
  const base = path.join(cwd, ".deed", "sessions");
  // 夹具要能问「那份文件应该在哪」：没有焦点时用这一档的目录名，一个目录都没有才按编号算。
  // 这两种情况都不该在展目录这一步抛 ENOENT ——那会把「还没开档」报成夹具出错。
  let names = [];
  try {
    names = fs.readdirSync(base);
  } catch {
    names = [];
  }
  const name = (id ? names.find((one) => one === id || one.startsWith(id + "--")) : names[0]) ?? id ?? "S01";
  return path.join(base, name);
};
export const briefs = (cwd) => {
  const dir = path.join(sessionDir(cwd), "accept");
  try {
    return fs.readdirSync(dir);
  } catch {
    return [];
  }
};
// A delivery that pins nothing cannot be checked afterwards, so the tests pin a
// file the way a real run does before a reviewed segment can be judged.
export const proof = (cwd, name = "proof.txt") => {
  fs.writeFileSync(path.join(cwd, name), name);
  return name;
};

// 账本可能比程序新：这一行是别人写下的真事，只是这本程序读不懂。
export const writeLines = (cwd, extra) => {
  const dir = path.join(cwd, ".deed", "ledger", "global");
  const file = fs.readdirSync(dir).find((one) => one.endsWith(".jsonl"));
  fs.appendFileSync(path.join(dir, file), extra.map((one) => JSON.stringify(one) + "\n").join(""));
};
export const planFile = (cwd) => path.join(sessionDir(cwd), "execute", "tasks.md");
export const acceptDir = (cwd) => path.join(sessionDir(cwd), "accept");
export const globalDir = (cwd) => path.join(cwd, ".deed", "ledger", "global");
// 账本里记的是相对工作区的正斜杠路径：清单、角色包、结论都在这一份档案的 accept/ 下。
export const relAccept = (cwd, name) => path.relative(cwd, path.join(acceptDir(cwd), name)).split(path.sep).join("/");
export const writePlan = (cwd, text) => fs.writeFileSync(planFile(cwd), text, "utf8");
export const readPlan = (cwd) => fs.readFileSync(planFile(cwd), "utf8");
// 目的不再是独立动作：它写在清单第一行（# 这一期要做成什么 下面那句），submit 记账。

// 这些助手走的是文件那条路（改清单 + submit）：它与 deed task 落同一批事件。
// 保留文件路是有意的——同一批事件的第二个写者也要有人测，否则命令路坏了没人知道是谁坏的。
// 重出一份草稿：清单是账本画出来的，所以"重画"就是把盘上那份扔掉再来一次。
// submit 记账之后自己也会重画，这里只在测试要"一份没有编辑过的现行草稿"时用。
export const freshPlan = (cwd) => {
  const file = planFile(cwd);
  if (fs.existsSync(file)) fs.rmSync(file);
  return deed(cwd, "plan");
};

const planLines = (cwd) => readPlan(cwd).split("\n");

export const writeEntry = (cwd, id, change) => {
  const lines = planLines(cwd);
  // 号后面可能是标题，也可能什么都没有（折起来的条目写回来时只要号）：两种都算它。
  const at = lines.findIndex((one) => new RegExp("^- \\[[ xX~?]\\] " + id + "(\\s|$)").test(one));
  // 交过的、判过的、延后、放弃的那两组在草稿上折成一行（号还在，条目本身不印了）。
  // 撤回一条交付就是从这一行开始的：照账本补一行 - [ ] T7 进去，标题与标准由账本说。
  if (at < 0) {
    const extra = change.box === "x" && change.claim ? ["  交付：" + change.claim] : change.why ? ["  理由：" + change.why] : [];
    while (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
    lines.push("", "- " + (change.box === "x" ? "[x]" : "[ ]") + " " + id, ...extra);
    writePlan(cwd, lines.join("\n"));
    return;
  }
  const next = lines.findIndex((one, i) => i > at && (one.startsWith("- ") || one.startsWith("## ") || one.startsWith("<!--")));
  const end = next < 0 ? lines.length : next;
  const body = lines.slice(at + 1, end);
  const tail = body.filter((one) => !one.startsWith("  交付：") && !one.startsWith("  理由："));
  lines[at] = change.box === "x" ? lines[at].replace(/^- \[[ x]\]/, "- [x]") : lines[at].replace(/^- \[[ x]\]/, "- [ ]");
  const extra = change.box === "x" && change.claim ? ["  交付：" + change.claim] : change.why ? ["  理由：" + change.why] : [];
  lines.splice(at + 1, end - at - 1, ...tail, ...extra);
  writePlan(cwd, lines.join("\n"));
};

// 加一条走文件路：写进清单再 submit（条目与段都是 submit 领的）。入口那条路见 taskAdd。
// 草稿尾部有一节「## 下一段」占位：留着它，新条目就会被当成"要开的下一段"。
export const addTask = (cwd, title, criteria, opts = {}) => {
  // 每次从账本重出一份草稿：加一条就 submit，磁盘上那份从不领先账本。
  // 这样换来的是，"上一期签收之后再加一条"落到新一期，而不是撞在旧清单上。
  const fresh = freshPlan(cwd);
  if (fresh.status !== 0) return fresh;
  let lines = readPlan(cwd).replace(/\s*$/u, "").split("\n");
  const placeholder = lines.findIndex((one) => /^## （/u.test(one));
  if (placeholder >= 0) lines = lines.slice(0, placeholder);
  while (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  // 标准只认「期望：」与「看：」两种写法：夹具给每一句补上前缀——用例里写的是"要看到什么"，
  // 不必让几百条都去改写法。
  const wording = /^\s*(?:期望|看)\s*[：:]/u.test(criteria)
    ? criteria
    : "看：" + criteria + "（命令退出 0）";
  // 夹具里的一句话本来就是"跑一遍看结果"：补一个能指的东西，别让规矩把几百条用例都挡住。
  lines.push("", "- ? " + title, "  标准：" + wording);
  writePlan(cwd, lines.join("\n") + "\n");
  return opts.session ? deed(cwd, "submit", "--session", opts.session) : deed(cwd, "submit");
};

// 加一条走入口：deed task add 一条命令（领号、开段、记标准）。
// 与上面的 addTask 是同一批事件的两种写法——谁坏了都能从另一条看出来。
export const taskAdd = (cwd, title, criteria, opts = {}) => {
  const wording = /^\s*(?:期望|看)\s*[：:]/u.test(criteria) ? criteria : "看：" + criteria + "（命令退出 0）";
  const args = ["task", "add", title, "--criteria", wording];
  if (opts.session) args.push("--session", opts.session);
  return deed(cwd, ...args);
};

// 交付：先真的动一个文件（submit 按快照差记下动过哪些路径），再勾上写一句。
export const deliverTask = (cwd, id, claim, opts = {}) => {
  // 默认替它写一个凭据文件；删文件那类场景用 keep，让"删掉"本身成为这次改动。
  const file = opts.file ?? "proof-" + id + ".txt";
  if (!opts.keep) {
    fs.mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true });
    fs.writeFileSync(path.join(cwd, file), claim);
  }
  // 被拒时把清单还原：一次没落地的改动不该留在文件里，下一次交付会被它连坐。
  const before = readPlan(cwd);
  writeEntry(cwd, id, { box: "x", claim });
  const out = deed(cwd, "submit");
  if (out.status !== 0) writePlan(cwd, before);
  return out;
};

export const undoDelivery = (cwd, id, why) => {
  const before = readPlan(cwd);
  writeEntry(cwd, id, { box: " ", why });
  const out = deed(cwd, "submit");
  if (out.status !== 0) writePlan(cwd, before);
  return out;
};

export const dropTask = (cwd, id, why) => {
  const lines = planLines(cwd);
  const at = lines.findIndex((one) => one.startsWith("- ") && one.includes(" " + id + " "));
  if (at < 0) throw new Error("清单里没有 " + id);
  lines[at] = lines[at].replace(/^- \[[ x]\]/, "~~");
  lines.splice(at + 1, 0, "  理由：" + why);
  writePlan(cwd, lines.join("\n"));
  return deed(cwd, "submit");
};



export const setGoal = (cwd, text) => {
  const file = planFile(cwd);
  if (!fs.existsSync(file)) {
    writePlan(cwd, ["# 这一期要做成什么", text].join("\n"));
  } else {
    const lines = readPlan(cwd).split("\n");
    const head = lines.findIndex((one) => one.startsWith("# "));
    if (head < 0) lines.unshift("# 这一期要做成什么", text);
    else if (head + 1 < lines.length) lines[head + 1] = text;
    else lines.push(text);
    writePlan(cwd, lines.join("\n"));
  }
  return deed(cwd, "submit");
};
