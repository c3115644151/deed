import fs from "node:fs";

import path from "node:path";

import { randomUUID } from "node:crypto";

import { detailOutcome } from "../../core/policy/phrase/outcome.mjs";

// 审查者落完结论，得有人把作者叫回来。账本里出现"结论"这一行就是那一刻：
// 适配器盯着它，出现了就开一轮，把结论说成一句人话。不猜、不转述——只说账本上有的事实。
//
// 为什么不用子代理自己的完成通知：审查者是另一个进程里的独立会话，它的结束提示回的是
// 它自己的父会话，主会话这边收不到。盯账本这条路与谁起的审查者无关，因此可靠。
// 叫人只认"事情有了结果"：结论、判决、推翻、签收、封存。清单出门（review.brief）不叫——
// 它只是"有人在读"，屏上看得见；把它也当成叫醒，就会变成"出清单 → 叫作者 → 作者动手 →
// 又出清单"的轮子，一轮一轮把自己转起来。
// 哪些行会「叫醒作者」。它和 core/policy/review/settled.mjs 的 SETTLING_KINDS 不是同一件事，
// 虽然只差一行：那张表回答「这份清单还有人在读吗」（撤回也算有结局），
// 这张表回答「哪件事值得开一轮」（撤回不叫人——作者自己撤的，再叫他一遍只是打转）。
const KINDS = new Set(["review.log", "verdict.pass", "review.overturn", "sign", "segment.seal"]);

// 账本最后几百行里，比 after 新的那些结论（按月文件走，月底跨文件也能接上）。
export function newVerdicts(root, after) {
  const dir = path.join(root, ".deed", "log");
  let names = [];
  try {
    names = fs.readdirSync(dir).filter((one) => /^\d{4}-\d{2}\.jsonl$/.test(one)).sort().slice(-2);
  } catch {
    return [];
  }
  const rows = [];
  for (const name of names) {
    let text = "";
    try {
      const full = path.join(dir, name);
      const size = fs.statSync(full).size;
      // 只读尾巴：账本会长到几十 MB，整份读一遍没必要。
      const start = Math.max(0, size - 256 * 1024);
      const fd = fs.openSync(full, "r");
      const buf = Buffer.alloc(size - start);
      fs.readSync(fd, buf, 0, buf.length, start);
      fs.closeSync(fd);
      text = buf.toString("utf8");
      if (start > 0) text = text.slice(text.indexOf("\n") + 1);
    } catch {
      continue;
    }
    for (const line of text.split("\n")) {
      if (!line.trim()) continue;
      let ev;
      try {
        ev = JSON.parse(line);
      } catch {
        continue;
      }
      if (!KINDS.has(ev.k)) continue;
      if (after !== null && !(String(ev.at) > after)) continue;
      rows.push(ev);
    }
  }
  return rows.sort((a, b) => (String(a.at) < String(b.at) ? -1 : 1));
}

// 一轮只唤醒一次：同一次落下的好几条（结论 + 判决）合成一句，别连开好几轮。
// 排队会滞后：长回合里这条消息可能十几分钟后才送到，那时账本早走远了。
// 所以每条都带上它自己在账本上的时间——读的人一眼看得出"这是哪一刻的事"。
const stampOf = (at) => String(at ?? "").slice(11, 19) + "Z";

export function wakeMessage(rows, doc) {
  const lines = rows.flatMap((one) => detailOutcome(one).map((line, n) => (n === 0 ? "· " + line + "（" + stampOf(one.at) + "）" : line)));
  return {
    id: randomUUID(),
    role: "user",
    content: [
      {
        type: "text",
        text: [
          "<system-reminder>",
          "deed · 审查那边有结论了（账本上刚落下，不是谁传话）：",
          ...lines,
          "接着做：不合格就按点名的条目改；通过就等人在面板上判。上面每条后面是它在账本上的时间——",
          "已经走得更远的话，以 deed state 为准，这条只是排队晚到的。",
          "</system-reminder>",
        ].join("\n"),
      },
    ],
    source: { kind: "deed-verdict" },
  };
}

// 一轮轮地问：第一次只记下水线（重载之后不重播旧结论），之后有新结论就把作者叫回来。
export async function pollVerdicts({ root, agent, state, log }) {
  const canWake = agent && (typeof agent.followup === "function" || typeof agent.send === "function");
  if (!canWake) return [];
  const rows = newVerdicts(root, state.armed ? state.watermark : null);
  // 第一次只记水线（重载之后不把旧结论当新消息再讲一遍）；从第二次起才说话。
  // 没有结论的时候水线停在 null，也要算"已经记过水线"，否则第一条结论会被吞掉。
  if (!state.armed) {
    state.armed = true;
    // 「旧账不重播」指的是盯账之前就有的那些行，不是"重启这一秒刚写的"。起点由起这条线的人
    // 给（state.since）；没给就退回水线，把刚发生的事吞掉——审查刚好在那一刻开始的时候，
    // 作者就一条消息都收不到，看起来像什么都没发生。
    const since = state.since ?? null;
    const fresh = since ? rows.filter((one) => String(one.at) >= String(since)) : [];
    state.watermark = rows.at(-1)?.at ?? null;
    if (fresh.length === 0) return [];
    const first = wakeMessage(fresh.slice(-1), null);
    if (agent.status === "running" && typeof agent.send === "function") {
      state.queued = true;
      agent.send(first, "next-turn", true);
    } else agent.followup(first);
    log?.("结论落到账本 · 叫作者回来 · " + fresh.map((one) => one.k).join("+"));
    return fresh;
  }
  if (rows.length === 0) return [];
  state.watermark = rows.at(-1).at;
  // 正在跑的时候只排一条：排队的那条会在下一轮开头才被读，那时账本早走远了，
  // 再往里塞第二条、第三条只是把"旧事"堆成一串，读的人还得逐条分辨。
  if (agent.status === "running" && typeof agent.send === "function") {
    if (state.queued) {
      log?.("结论又落了，但已经有一条排着 · 合并进下一轮 · " + rows.at(-1).k);
      return [];
    }
    state.queued = true;
    agent.send(wakeMessage(rows.slice(-1), null), "next-turn", true);
    log?.("结论落到账本 · 排到下一轮 · " + rows.at(-1).k);
    return rows;
  }
  // 空闲：直接开一轮，把最新那一条说一遍（多条的，前几条已经没意义了）。
  agent.followup(wakeMessage(rows.slice(-1), null));
  log?.("结论落到账本 · 叫作者回来 · " + rows.at(-1).k);
  return rows;
}
