// cli/submit/run.mjs：真跑一条命令，并把它的数读出来（--run 与「期望：」都走这里）。
// 它动的是真的工作区——这是 io 那一侧的东西，所以留在 cli 层，不进 core。
import { launchSync } from "../../lib/proc.mjs";

import fs from "node:fs";

import path from "node:path";

import { workingTreeSha } from "../../lib/checkpoint.mjs";


import { ROOT, fail } from "../session.mjs";

import { expectLines, fileChecks } from "../submit-body.mjs";

export const summary = (text) => {
  const num = (name) => {
    const hit = new RegExp("(?:^# " + name + " |\u2139 " + name + " )(\\d+)", "mu").exec(text);
    return hit ? Number(hit[1]) : null;
  };
  return { tests: num("tests"), pass: num("pass"), fail: num("fail") };
};

// 自己是在测试进程里被调起来的（node --test 会给子进程设 NODE_TEST_CONTEXT）：
// 把那个变量带进被测命令，它的总结行会换成另一种格式，条数就采不到。
export const cleanEnv = () => {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return env;
};

// 跑之前取的那一棵树的 sha 由调用方交进来（observeRun 已经称过一次）：
// 同一份字节在一批里被称两遍，就是几十次多余的 git。没给时自己称一次，保持能单独调用。
export const runOnce = (command, known = null) => {
  // 跑之前取这一棵树的 sha：命令自己可能写工作区（测试会造临时文件），跑完之后
  // 那份字节已经不是"我要交的那份"了——记的是它跑之前站的那一版。
  const fingerprint = known ?? workingTreeSha(ROOT);
  const at = new Date().toISOString();
  const r = launchSync(command, { shell: true, cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 24, env: cleanEnv() });
  const text = (r.stdout ?? "") + (r.stderr ?? "");
  return { command, exit: r.status ?? -1, ...summary(text), fingerprint, at, tail: text.trim().split("\n").slice(-4).join(" / ") };
};

// 同一份字节上跑过的同一条命令，不必再跑：那次的结果连同它站的那一版指纹都在账本里。
// 认它的只有一条——指纹一样。变了就照旧真跑，绝不拿旧数冒充新的。
export const runCachePath = () => path.join(ROOT, ".deed", "tmp", "runs.json");
export const readRunCache = () => {
  try {
    return JSON.parse(fs.readFileSync(runCachePath(), "utf8"));
  } catch {
    return {};
  }
};
export const writeRunCache = (fingerprint, entry) => {
  try {
    fs.mkdirSync(path.dirname(runCachePath()), { recursive: true });
    const all = readRunCache();
    all[fingerprint] = entry;
    fs.writeFileSync(runCachePath(), JSON.stringify(all, null, 1) + "\n", "utf8");
  } catch {
    // 缓存写不进去不影响记账：它省的只是时间，不是事实。
  }
};
export const cachedRun = (command, fingerprint) => {
  const one = readRunCache()[fingerprint];
  if (!one || one.command !== command) return null;
  return one;
};
export const reusedRun = (events, command, fingerprint) => {
  for (let at = events.length - 1; at >= 0; at -= 1) {
    const one = events[at];
    if (one.k !== "task.done" || !one.run) continue;
    if (one.run.command !== command || !one.run.fingerprint) continue;
    if (one.run.fingerprint !== fingerprint) continue;
    return one.run;
  }
  return null;
};

// 跑过的是什么、退出几比几：这一句是当场回执，也是「可复核」这个词的出处。
// 复用同一份字节上跑过的那次时明说复用——不说，读的人会以为刚又跑了一遍。
export const sayRun = (observed, { reused = false } = {}) => {
  if (!observed) return;
  const counts =
    observed.tests === null
      ? ""
      : " · " + observed.pass + "/" + observed.tests + " 通过" + (observed.fail ? "，失败 " + observed.fail : "");
  // 预期非零时不写「通过」，写「预期」：读的人要知道这个数是这一条要的，不是捡来的。
  const expected = Number(observed.expectExit ?? 0);
  const exit = "退出 " + observed.exit + (expected !== 0 && observed.exit === expected ? "（预期）" : "");
  console.log("  运行 · " + observed.command + " · " + exit + counts + (reused ? " · 复用同一份字节上跑过的那次" : ""));
  if (observed.tail) console.log("      " + observed.tail);
};

// 交付记录里写着多少比多少，与 --run 采到的对不上就是抄来的数：比法与那句拒绝都在
// cli/submit-body.mjs 的 numbersRefusal 里——这里只负责在被拒时停下。

// 交回真跑过的那几条：账本里要留下「这条说法是怎么核的」，不然它只是话。
// 「看：<路径> 里写着「那句话」」——打开文件就能核，不用跑命令。
// 文件不在、或者那句话不在：这一条交付就不成立（作者自己起的标题不等于写进去了）。
export const runFileChecks = (item) => {
  const list = fileChecks(item.criteria ?? "");
  if (process.env.DEED_DEBUG_CHECK) console.error("[check]", item.id, JSON.stringify(item.criteria), "->", list.length);
  const done = [];
  for (const one of list) {
    const full = path.join(ROOT, one.path);
    if (!fs.existsSync(full))
      fail(item.id + " 的标准指着「" + one.path + "」，这个文件不在工作区里：标准要指一份交得出来的文件");
    const text = fs.readFileSync(full, "utf8");
    if (!text.includes(one.want))
      fail(item.id + " 的标准说「" + one.path + "」里写着「" + one.want + "」，实际没有：先把那句话写进去，或者改标准");
    done.push({ path: one.path, want: one.want });
  }
  return done;
};

export const runExpectations = (item) => {
  const list = expectLines(item.claim ?? "");
  const done = [];
  if (list.length > 5) fail(item.id + " 写了 " + list.length + " 条期望：一次交付最多核 5 条，多的写进下一次的交付记录");
  for (const one of list) {
    const r = launchSync(one.command, { shell: true, cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 24, env: cleanEnv() });
    const text = (r.stdout ?? "") + (r.stderr ?? "");
    if (text.includes(one.want)) {
      done.push({ command: one.command, want: one.want });
      continue;
    }
    // 空输出没法用「要看到什么」表达：那条命令本来就什么都不印（process.exit(0)）。
    // 第一次用的人会写「=> 无输出」，然后被拒，却不知道这不能表达。
    const shown = text.trim().split("\n").slice(0, 2).join(" / ").slice(0, 200);
    fail(
      item.id + " 的期望没跑出来：命令「" + one.command + "」要看到「" + one.want + "」，实际是「" + shown + "」" +
        (text.trim() === "" ? "。这条命令没有输出——「要看到什么」只能写它印出来的字，空输出无法表达：改为一条会打印内容的命令，或把这一条写成 看：" : ""),
    );
  }
  return done;
};
