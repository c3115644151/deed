import { randomUUID } from "node:crypto";
import { readSince } from "../../lib/store.mjs";

import { detailOutcome, wakes } from "../../core/policy/phrase/outcome.mjs";

// 审查者落完结论，得有人把作者叫回来。账本里出现"结论"这一行就是那一刻：
// 适配器盯着它，出现了就开一轮，把结论说成一句人话。不猜、不转述——只说账本上有的事实。
//
// 为什么不用子代理自己的完成通知：审查者是另一个进程里的独立会话，它的结束提示回的是
// 它自己的父会话，主会话这边收不到。盯账本这条路与谁起的审查者无关，因此可靠。
// 叫人只认"事情有了结果"：结论、判决、推翻、签收、封存。清单出门（review.brief）不叫——
// 它只是"有人在读"，屏上看得见；把它也当成叫醒，就会变成"出清单 → 叫作者 → 作者动手 →
// 又出清单"的轮子，一轮一轮把自己转起来。
// （哪几份有结局由 due 带出来：core/facts/review.mjs 的 settledSheets；这里只负责叫醒。）
// 「哪件事值得开一轮」在判断层一处（core/policy/phrase/outcome.mjs 的 wakes）：
// 这张表回答的问题与那套话术是同一个——从前往这里抄了一份白名单，改一处另一处不跟。


// 账本最后那一截由 lib/store 读（readSince）：月文件名、尾窗多大、坏行怎么算，
// 都归账本那一层。适配器只做一件事——"有没有值得开一轮的新行"。
// 一行读不动不叫停这条线：它报个数，叫醒照旧（"账本坏了要人来看"那句话属于
// deed check --ledger，不属于这里）。
export function newVerdicts(root, after, log = null) {
  const { events, broken } = readSince(root, after);
  if (broken > 0) log?.("账本尾巴里有 " + broken + " 行读不动，叫醒照旧");
  return events.filter((one) => wakes(one));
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

// 把一句话送到作者那里：正在跑就用 steer（发给下一步，不等这一轮结束——
// 排成"下一轮才读"的用户消息等于让他白跑一轮，长回合里更是一条都收不到）；
// 空着就用 followup 开一轮。
const sayTo = (agent, message) => {
  if (agent.status === "running" && typeof agent.steer === "function") {
    agent.steer(message);
    return "steered";
  }
  if (typeof agent.send === "function" && typeof message === "object" && agent.status === "running") {
    agent.send(message, "next-step", true);
    return "steered";
  }
  if (typeof agent.followup === "function") {
    agent.followup(message);
    return "woke";
  }
  return "nowhere";
};

// 一轮轮地问：第一次只记下水线（重载之后不重播旧结论），之后有新结论就把作者叫回来。
export async function pollVerdicts({ root, agent, state, log }) {
  const canWake = agent && (typeof agent.followup === "function" || typeof agent.send === "function" || typeof agent.steer === "function");
  if (!canWake) return [];
  const rows = newVerdicts(root, state.armed ? state.watermark : null, log);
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
    sayTo(agent, wakeMessage(fresh.slice(-1), null));
    log?.("结论落到账本 · 叫作者回来 · " + fresh.map((one) => one.k).join("+"));
    return fresh;
  }
  if (rows.length === 0) return [];
  state.watermark = rows.at(-1).at;
  // 只送最新那一条：多条的，前几条已经没意义了（账本走得更远时以 deed state 为准）。
  sayTo(agent, wakeMessage(rows.slice(-1), null));
  log?.("结论落到账本 · 叫作者回来 · " + rows.at(-1).k);
  return rows;
}
