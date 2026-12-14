// store: the ledger on disk. Append-only, one line per event, monthly files.

import fs from "node:fs";
import path from "node:path";

export const DEED_DIR = ".deed";

export function paths(root) {
  const dir = path.join(root, DEED_DIR);
  return {
    dir,
    // 全局账本按月份分片（尾巴读只认这里）；每份档案一本自己的账。
    ledger: path.join(dir, "ledger"),
    global: path.join(dir, "ledger", "global"),
    // 档案的文档：sessions/<id>[--名字]/{discuss,execute,accept}
    sessions: path.join(dir, "sessions"),
    config: path.join(dir, "config.json"),
    // 审查者的临时区：清单发出时开、结论落地时删。它不属于工作区，也不进账本。
    tmp: path.join(dir, "tmp"),
  };
}

export function ensureDirs(root) {
  const p = paths(root);
  for (const dir of [p.dir, p.ledger, p.global, p.sessions, p.tmp]) fs.mkdirSync(dir, { recursive: true });
  return p;
}

// 一份档案的账本：ledger/S01.jsonl。文件名只认编号——档案改名不动账本。
export const sessionLedger = (root, id) => path.join(paths(root).ledger, String(id) + ".jsonl");

// 账本里存相对路径，且一律正斜杠：换个系统读这本账，路径还认得。
export const rel = (root, target) => path.relative(root, target).split(path.sep).join("/");

const monthFile = (at) => `${at.slice(0, 7)}.jsonl`;

// 落在哪一本：没有会话的行（设置、档案开合、焦点）进全局账本，按月份分片；
// 点名了会话的行进那一份档案自己的账（ledger/S01.jsonl）。物理分两处，逻辑仍是一条流：
// readEvents 把两边读回来，按事件的时刻排序——顺序由事实决定，不由文件夹决定。
const ledgerFile = (root, p, event) =>
  event.s === null || event.s === undefined ? path.join(p.global, monthFile(event.at)) : sessionLedger(root, event.s);

export function append(root, event) {
  const p = ensureDirs(root);
  fs.appendFileSync(ledgerFile(root, p, event), `${JSON.stringify(event)}\n`, "utf8");
  return event;
}

// A batch lands as one write: a plan that says four things either all of them
// happened or none did. Rows can still sit in two monthly files when a batch
// crosses midnight, so group by month and write each group once.
export function appendMany(root, events) {
  if (events.length === 0) return [];
  const p = ensureDirs(root);
  const byFile = new Map();
  for (const event of events) {
    const file = ledgerFile(root, p, event);
    if (!byFile.has(file)) byFile.set(file, []);
    byFile.get(file).push(event);
  }
  for (const [file, rows] of byFile)
    fs.appendFileSync(file, rows.map((one) => JSON.stringify(one) + "\n").join(""), "utf8");
  return events;
}


// Two agents can be told to record at the same moment. Line appends are atomic
// enough, but "read the ledger, decide the next id, append" is not: without a
// lock both sides pick T3. The lock names its holder (pid + start time); it is
// taken over only when that pid is provably gone, so a slow writer is never cut
// and a crashed one does not block the next writer for ten seconds.
// 锁的持有者退出后，pid 号可能被系统立刻发给另一个进程：只看 pid 是否活着，会把留下的锁当成还在用的，
// 于是后来的人白白等到超时。加一条与号无关的看法：锁龄超过 LOCK_STALE_MS 就是没人推进的锁——
// 写一次账本是几十毫秒的事，一份锁活过十秒只可能是留下的。
const LOCK_STALE_MS = 10000;
const LOCK_WAIT_MS = 12000;
const LOCK_GRACE_MS = 250;

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function holderOf(lock) {
  try {
    const info = JSON.parse(fs.readFileSync(lock, "utf8"));
    return { pid: info.pid, start: info.start };
  } catch {
    return null;
  }
}

function alive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}

// Two cases, and only two: a lock that does not name a usable holder yet —
// unreadable, or valid JSON without a positive pid — is given a short grace,
// since its writer may be between create and write; a lock whose named holder
// is gone is taken at once. A live holder is never cut, however long it writes.
function abandonable(age, info) {
  if (age > LOCK_STALE_MS) return true;
  if (!Number.isInteger(info?.pid) || info.pid <= 0) return age > LOCK_GRACE_MS;
  return !alive(info.pid);
}

export function withLock(root, fn) {
  const p = ensureDirs(root);
  const lock = path.join(p.ledger, "lock");
  const deadline = Date.now() + LOCK_WAIT_MS;
  const mine = JSON.stringify({ pid: process.pid, start: Date.now() });
  for (;;) {
    try {
      fs.writeFileSync(lock, mine, { flag: "wx" });
      break;
    } catch (err) {
      if (err.code !== "EEXIST") throw err;
      let age = 0;
      try {
        age = Date.now() - fs.statSync(lock).mtimeMs;
      } catch {
        continue;
      }
      if (abandonable(age, holderOf(lock))) {
        try {
          fs.rmSync(lock, { force: true });
        } catch {
          /* another process got there first */
        }
        continue;
      }
      if (Date.now() > deadline) {
        const info = holderOf(lock);
        throw new Error(
          "账本正被另一个进程占着（.deed/ledger/lock 由 pid " +
            (info?.pid ?? "?") +
            " 持有，锁龄 " +
            Math.round(age / 1000) +
            " 秒），等它做完再来",
        );
      }
      sleep(20);
    }
  }
  try {
    return fn();
  } finally {
    try {
      fs.rmSync(lock, { force: true });
    } catch {
      /* already gone */
    }
  }
}

export function readEvents(root) {
  const p = paths(root);
  const files = [];
  try {
    for (const name of fs.readdirSync(p.global)) if (/^\d{4}-\d{2}\.jsonl$/.test(name)) files.push(path.join(p.global, name));
  } catch {
    /* 还没有全局账本：下面的档案账本可能已经在 */
  }
  try {
    for (const name of fs.readdirSync(p.ledger)) if (/^S[\w.-]+\.jsonl$/.test(name)) files.push(path.join(p.ledger, name));
  } catch {
    /* 还没有账本 */
  }
  if (files.length === 0) return [];
  files.sort();
  const events = [];
  for (const file of files) {
    const name = path.relative(root, file).split(path.sep).join("/");
    const text = fs.readFileSync(file, "utf8");
    for (const [index, line] of text.split("\n").entries()) {
      if (!line.trim()) continue;
      try {
        events.push(JSON.parse(line));
      } catch {
        throw new Error(`${name} 第 ${index + 1} 行不是合法事件：账本坏了要人来看`);
      }
    }
  }
  // The month in a file name is the writer's clock, not the fact: a machine
  // whose clock went backwards can put a later event in an earlier file. Order
  // by the event's own instant, keeping file order for equal instants.
  return events.sort((left, right) => (left.at < right.at ? -1 : left.at > right.at ? 1 : 0));
}

// 只读尾巴：账本会长到几十 MB，叫醒的人每两秒读一次，整份读一遍没必要。
// 两个月文件盖得住跨月的那条线；坏行跳过但报个数——叫醒的目的是"有人该动了"，
// 一行读不动不该让整个钩子停摆，也不该由适配器自己决定怎么处理账本格式。
// 「账本坏了要人来看」那句话属于 deed check --ledger，属于命令行，不属于这条尾巴。
export function readSince(root, after, { files = 2, tailBytes = 256 * 1024 } = {}) {
  const p = paths(root);
  let names = [];
  try {
    names = fs.readdirSync(p.global).filter((name) => /^\d{4}-\d{2}\.jsonl$/.test(name)).sort().slice(-files);
  } catch {
    names = [];
  }
  // 档案账本也要读：清单出门、结论落地、交付都落在那一本里。它们是一档一本、长度有界，
  // 整份读不贵；只读尾巴这条省法只对全局那本按月分片的账有意义。
  let sessionFiles = [];
  try {
    sessionFiles = fs
      .readdirSync(p.ledger)
      .filter((name) => /^S[\w.-]+\.jsonl$/.test(name))
      .map((name) => path.join(p.ledger, name));
  } catch {
    sessionFiles = [];
  }
  const events = [];
  let broken = 0;
  const take = (text) => {
    for (const line of text.split("\n")) {
      if (!line.trim()) continue;
      let ev;
      try {
        ev = JSON.parse(line);
      } catch {
        broken += 1;
        continue;
      }
      if (after !== null && !(String(ev.at) > after)) continue;
      events.push(ev);
    }
  };
  for (const name of names) {
    try {
      const full = path.join(p.global, name);
      const size = fs.statSync(full).size;
      const start = Math.max(0, size - tailBytes);
      const fd = fs.openSync(full, "r");
      const buf = Buffer.alloc(size - start);
      fs.readSync(fd, buf, 0, buf.length, start);
      fs.closeSync(fd);
      let text = buf.toString("utf8");
      if (start > 0) text = text.slice(text.indexOf("\n") + 1);
      take(text);
    } catch {
      continue;
    }
  }
  for (const full of sessionFiles) {
    try {
      take(fs.readFileSync(full, "utf8"));
    } catch {
      continue;
    }
  }
  return { events: events.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)), broken };
}

// 设置的默认值是空的：deed 不知道你的工作区长什么样，替所有工作区写下一串门命令
// 等于替它们做判断，还会让没被写进去的目录悄悄免审。要免审就由工作区自己声明。
// 「哪些路径必须审」（review.required / review.exempt）不在默认值里：那一对声明已经撤掉
// （§17.4，审查没有门之后它没有读者）。旧账本里记过的照读，新工作区不再产生。
// team 与 sign 是两格偏好，不是门：一个说这个工作区有几个执行者（solo 时 delegate 不派活），
// 一个说签收这一下谁按（agent 时命令面过一次签收闸就能记账）。两格的默认值让没写过设置的工作区
// 也有答案，deed settings 只读时印的就是它们。
export const DEFAULT_CONFIG = {
  gates: { commit: [], check: [] },
  board: { port: 7317 },
  team: "team",
  sign: "user",
};

// The file, exactly as written. Drift is measured against this: the merged view
// below fills in defaults, which would hide a key someone deleted by hand.
export function readConfigFile(root) {
  const p = paths(root);
  if (!fs.existsSync(p.config)) return null;
  // Windows 上的编辑器（记事本、VS Code 的旧默认）会在开头写 BOM；JSON.parse 不认它，
  // 而这个文件本来就是要人手动改的，所以读的时候先剥掉，不让编码问题变成"设置 JSON 坏了"。
  return JSON.parse(fs.readFileSync(p.config, "utf8").replace(/^\uFEFF/, ""));
}

export function writeConfig(root, config) {
  const p = ensureDirs(root);
  fs.writeFileSync(p.config, `${JSON.stringify(config, null, 2)}\n`, "utf8");
}

