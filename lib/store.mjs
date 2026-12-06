// store: the ledger on disk. Append-only, one line per event, monthly files.

import fs from "node:fs";
import path from "node:path";
import { digest } from "../core/digest.mjs";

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

// 落在哪一本：没有会话的行（审查设置、档案开合、焦点）进全局账本，按月份分片；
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
const LOCK_WAIT_MS = 10000;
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

// 审查设置的默认值是空的：deed 不知道你的工作区长什么样，替所有工作区写下一串必审目录
// 等于替它们做判断，还会让没被写进去的目录悄悄免审。要免审就由工作区自己声明。
// 「哪些路径必须审」（review.required / review.exempt）不在默认值里：那一对声明已经撤掉
// （§17.4，审查没有门之后它没有读者）。旧账本里记过的照读，新工作区不再产生。
export const DEFAULT_CONFIG = {
  gates: { commit: [], check: [] },
  board: { port: 7317 },
};

// The file, exactly as written. Drift is measured against this: the merged view
// below fills in defaults, which would hide a key someone deleted by hand.
export function readConfigFile(root) {
  const p = paths(root);
  if (!fs.existsSync(p.config)) return null;
  // Windows 上的编辑器（记事本、VS Code 的旧默认）会在开头写 BOM；JSON.parse 不认它，
  // 而这个文件本来就是要人手动改的，所以读的时候先剥掉，不让编码问题变成"审查设置 JSON 坏了"。
  return JSON.parse(fs.readFileSync(p.config, "utf8").replace(/^\uFEFF/, ""));
}

export function writeConfig(root, config) {
  const p = ensureDirs(root);
  fs.writeFileSync(p.config, `${JSON.stringify(config, null, 2)}\n`, "utf8");
}

// Where the workspace stood at the last delivery. The review threshold needs the
// paths work actually moved, not the ones a task claims; this snapshot is how
// "actually" is measured without asking the workspace to be a git repository.
// 快照是"上一次交付时工作区停在哪"，不是把本机的草稿也算进去。
const SKIP_DIRS = new Set([".deed", ".git", "node_modules", ".shots", ".tmp", ".archify", ".idea", ".vscode"]);
const MAX_HASH_BYTES = 4_000_000;

// A file too large to hash is not "unchanged", it is "not weighed". It keeps a
// marker made of its size: a new one, or one whose size moved, still reads as a
// change, so a task cannot cover it by declaring only the files it did touch.
// What the marker cannot see is a same-size edit inside such a file; that is the
// one blind spot this snapshot is allowed to have, and it is written down.
const unweighed = (size) => "!size:" + size;

function scanWorkspace(root) {
  const found = new Map();
  const walk = (dir) => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (SKIP_DIRS.has(entry.name)) continue;
      // 名字里带 % 的是没被展开的环境变量（一台输入法把 %SystemDrive%\\… 落进了工作区）。
      // 那不是工作区里的内容，也不该出现在"这次交付动了什么"里。
      if (entry.name.includes("%")) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!entry.isFile()) continue;
      let size = 0;
      try {
        size = fs.statSync(full).size;
      } catch {
        continue;
      }
      const relative = path.relative(root, full).split(path.sep).join("/");
      if (size > MAX_HASH_BYTES) {
        found.set(relative, unweighed(size));
        continue;
      }
      try {
        found.set(relative, digest(fs.readFileSync(full)));
      } catch {
        // Recorded rather than dropped: a file this delivery could not read is a
        // path it cannot vouch for, and vouching for it silently is the bug.
        found.set(relative, "!unreadable");
      }
    }
  };
  walk(root);
  return found;
}

// 工作区此刻的指纹：把"路径 → 内容"整排哈希一遍。它回答的是"这份字节有没有变"，
// 不是"谁改的"——用来判断一次跑过的结果还算不算数（同一份字节上跑出来的数才可复用）。
// 大文件只记大小（与快照同一个盲区，写在这里；读不动记 !unreadable）。
export function workspaceFingerprint(root) {
  const now = scanWorkspace(root);
  const text = [...now.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => k + "\u0000" + v).join("\n");
  return digest(text);
}

export function snapshotPath(root) {
  return path.join(ensureDirs(root).dir, "workspace.json");
}

export function readSnapshot(root) {
  try {
    return JSON.parse(fs.readFileSync(snapshotPath(root), "utf8"));
  } catch {
    return {};
  }
}

// Two deliveries can scan at the same moment and land one after the other; the
// second scan may have started before the first one's file existed. Replacing
// the snapshot would then drop a path the other writer just recorded. Merge
// instead: keep an old entry only if the file still hashes to what was recorded,
// and let this scan win wherever it has something to say.
export function writeSnapshot(root, files) {
  const before = readSnapshot(root);
  const merged = new Map(files);
  for (const [file, pinned] of Object.entries(before)) {
    if (merged.has(file)) continue;
    let seen;
    try {
      const full = path.join(root, file);
      const size = fs.statSync(full).size;
      seen = size > MAX_HASH_BYTES ? unweighed(size) : digest(fs.readFileSync(full));
    } catch {
      continue;
    }
    if (seen === pinned) merged.set(file, pinned);
  }
  const ordered = {};
  for (const key of [...merged.keys()].sort()) ordered[key] = merged.get(key);
  fs.writeFileSync(snapshotPath(root), JSON.stringify(ordered, null, 1) + "\n", "utf8");
  return ordered;
}

// Paths that differ from the last snapshot, in either direction: a deleted file
// is a change too, and the ledger records it the same way.
export function changedPaths(root) {
  const before = readSnapshot(root);
  const now = scanWorkspace(root);
  const changed = [];
  for (const [file, digest] of now) if (before[file] !== digest) changed.push(file);
  for (const file of Object.keys(before)) if (!now.has(file)) changed.push(file);
  return { changed: changed.sort(), now };
}
