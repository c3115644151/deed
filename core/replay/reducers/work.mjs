// work 域（一）：条目怎么立、怎么改说法、怎么在段之间挪。
// 第二件事（交付、撤回、延后、放弃）在 delivery.mjs——那是状态的转向，不是记账。
// 纯重放：doc 与 ev 进，改 doc；不读盘、不看时钟。
import { bumpCriteria, setCriteria, setOrder, setSource, setTitle } from "../../facts/task-state.mjs";

import { exportTo } from "../../facts/topic-state.mjs";


import { noway } from "../../facts/errors.mjs";

import { sessionOf } from "../../facts/session-of.mjs";
import { taken } from "../../facts/session.mjs";

import { segmentOf, editable } from "../../facts/segment.mjs";


import { taskOf } from "../../facts/task.mjs";



import { CARRY_HANDLERS } from "./work-carry.mjs";

export const HANDLERS = {
  ...CARRY_HANDLERS,
  "task.add": (doc, ev) => {        const session = sessionOf(doc, ev);
        if (taken(session, ev.id)) noway(`这个会话里已经有 ${ev.id} 了`, "twice");
        session.ids.add(ev.id);
        // 清单已经把这条活排进某一段时，就落在那一段：它可能还在排队，
        // 是否接收交付是规则的事，重放只负责把行读对。
        const planned = ev.segment === undefined ? null : session.segments.find((one) => one.id === ev.segment) ?? null;
        if (ev.segment !== undefined && !planned) noway(`账本里没有段 ${ev.segment}：条目不能落在没声明过的段上`, "not-here");
        if (planned && planned.closedAt !== null) noway(`段 ${planned.id} 已经关闭：新条目进不去`, "not-now");
        const segment = planned ?? segmentOf(session, ev.at, ev.v ?? 1);
        // 条目从哪来：「第 N 轮」，或旧账本里真记过的三个号（D 已定 / O 未定 / R 已否）。
        // 旧账本里的议题号（I1）照读，但议题那一层撤了，不再产生新的出口。
        // 号必须真在账本里：否则「从哪来」成了一句随手指的话，那条链的第一环就断了。
        const from = ev.topic === undefined || ev.topic === null ? null : String(ev.topic);
        const known = from === null || /^第\s*\d+\s*轮$/u.test(from) ||
          session.decided.some((one) => one.id === from) ||
          session.opens.some((one) => one.id === from) ||
          session.rejects.some((one) => one.id === from) ||
          session.topics.some((one) => one.id === from);
        if (from !== null && !known) noway(`账本里没有 ${from}：条目不能来自没记下来过的东西（写 第 N 轮，或者指一条旧账本里记过的号）`, "not-here");
        if (from !== null && /^D\d+$/u.test(from)) {
          const one = session.decided.find((it) => it.id === from);
          if (one.overturnedAt !== null) noway(`${one.id} 已经被推翻过：它不能当来源`);
        }
        const home = from === null ? null : session.topics.find((one) => one.id === from) ?? null;
        if (home) {
          if (home.state !== "released") noway(`议题 ${home.id} 还没锁定出口：它还不能拆成条目`);
        exportTo(home, ev.id, ev.at);
        }
        session.tasks.push({
          id: ev.id,
          title: ev.title,
          criteria: ev.criteria,
          // 条目自带依据：能点回原文的锚点。标题自己说清要解决什么现象。
          source: ev.source ?? null,
          topic: from,
          files: ev.files ?? [],
          segment: segment.id,
          createdAt: ev.at,
          // 这一段最后一次"被改动"的时刻，条目自己的生命周期都算：加了、交了、
          // 收回了、延后了、弃掉了。清单与结论都拿它比新旧。
          touchedAt: ev.at,
          status: "todo",
          evidence: [],
          undone: [],
          // 撤回过的放弃：放弃错了撤回来，这条条目要能说清它走过那一遭。
          revived: [],
          // 同段里谁先做。它不进门也不进结论，只决定印出来的顺序。
          order: ev.order ?? null,
          // 背景：为什么是这件事、它从哪来——让没读过前面几十轮的人也敢动手。
          background: ev.background ?? null,
          changed: [],
          sizes: {},
          deferredWhy: null,
          // 开工那一刻的检查点：交付时用它算「这条条目到底动了什么」。
          checkpoints: ev.ck ? [ev.ck] : [],
          // 同一份档案里，这条活此刻被哪个 worker 领走；没有就是 null。
          claim: null,
          owner: null,
        });
        return;
  },
  "task.background": (doc, ev) => {        const session = sessionOf(doc, ev);
        const task = taskOf(session, ev.id);
        editable(session, task);
        task.background = String(ev.background);
        return;
  },
  "task.context": (doc, ev) => {        const session = sessionOf(doc, ev);
        const task = taskOf(session, ev.id);
        editable(session, task);
        setSource(task, ev.source);
        return;
  },
  "task.title": (doc, ev) => {        const session = sessionOf(doc, ev);
        const task = taskOf(session, ev.id);
        editable(session, task);
        setTitle(task, ev.title, ev.at);
        // 改标题也算这条被动了：重审时"自上次判定以来动过"要看得见它。
        return;
  },
  "task.criteria": (doc, ev) => {        const session = sessionOf(doc, ev);
        const task = taskOf(session, ev.id);
        editable(session, task);
        setCriteria(task, ev.criteria, ev.at);
        bumpCriteria(task);
        return;
  },
  "task.order": (doc, ev) => {        const session = sessionOf(doc, ev);
        const task = taskOf(session, ev.id);
        editable(session, task);
        setOrder(task, ev.order, ev.at);
        return;
  },
};
