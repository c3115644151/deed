// session 域：一期怎么开、怎么结束；项目声明、审查设置、目的的改动也在这一域。
// 纯重放：doc 与 ev 进，改 doc；不读盘、不看时钟。
// 一个 kind 一个函数——加一类事实就是加一个函数，不改别人的分支。
import { closeAt, endByShelve, endBySign, setGoal, setName, setTitle } from "../../facts/session-state.mjs";
import { MEANING, meaningOf } from "../../events/shape.mjs";


import { noway } from "../../facts/errors.mjs";

import { sessionOf } from "../../facts/session-of.mjs";
import { newSession } from "../../facts/session.mjs";
import { phaseById } from "../../facts/roadmap.mjs";
import { settledStatus } from "../../facts/segment.mjs";






export const HANDLERS = {
  // 开一份档案：编号来自行本身（调用方用 nextSessionId 取，账本给号），开出来就聚焦到它。
  "session.open": (doc, ev) => {
    if (doc.sessions.some((one) => one.id === ev.id)) noway(`会话 ${ev.id} 已经有了：编号不许撞车`);
    if (doc.roadmap) {
      if (!ev.phase) noway("整体计划需要一个计划段：开期要写 --phase P1");
      const phase = doc.roadmap.phases.find((one) => one.id === ev.phase);
      if (!phase) noway("整体计划里没有这个计划段：" + ev.phase);
      if (doc.roadmap.active && doc.roadmap.active !== ev.phase)
        noway("计划段 " + doc.roadmap.active + " 还在进行：先把它的期签收或搁下");
      for (const dep of phase.dependsOn ?? [])
        if (phaseById(doc.roadmap, dep)?.status !== "done")
          noway("计划段 " + ev.phase + " 还不能开始：依赖 " + dep + " 没有完成");
    } else if (ev.phase) {
      noway("这个工作区还没有整体计划：先 deed roadmap --goal \"…\"");
    }
    const session = newSession(doc, ev.at, typeof ev.own === "string" ? ev.own : null, ev.id, ev.phase ?? null);
    doc.focus = session.id;
    return;
  },
  // 焦点：同时只有一份。归档的档案被指到，它自己就变回活跃（状态是算出来的，不是写出来的）。
  "focus": (doc, ev) => {
    const found = doc.sessions.find((one) => one.id === ev.id);
    if (!found) noway(`账本里没有这个会话：${ev.id}`);
    doc.focus = found.id;
    return;
  },
  "project.declare": (doc, ev) => {        doc.project = {
          at: ev.at,
          by: ev.by ?? null,
          shape: ev.shape,
          background: ev.background ?? "",
          layers: (ev.layers ?? []).map((one) => {
            const dir = String(one.dir).replace(/^\/+|\/+$/gu, "");
            // 角色是"这个目录在范式里算哪一格"：目录名可以跟范式不一样（cli 是 app），
            // 但要说清它是哪一格，否则"结构对不对"就没有可判的东西。
            return {
              role: String(one.role ?? dir).replace(/^\/+|\/+$/gu, ""),
              dir,
              mayImport: Array.isArray(one.mayImport) ? [...one.mayImport] : [],
              // 结构类：脊柱/实体/通道/支撑。没写就是没声明，检查按路径默认。
              ...(one.class ? { class: one.class } : {}),
            };
          }),
          extras: (ev.extras ?? []).map((one) => String(one).replace(/^\/+|\/+$/gu, "")),
          // 项目区：diff 的计算范围。没声明过就是全区（空数组＝不缩小）。
          areas: (ev.areas ?? []).map((one) => ({
            dir: String(one.dir).replace(/^\/+|\/+$/gu, ""),
            ...(one.kind === undefined ? {} : { kind: String(one.kind) }),
          })),
          // 合格标准（project.checks）已经下线：逼每条交付去跑一个可能与这条活无关的命令，
          // 跑不了就要编。旧账本里的声明照读成 checks，新声明收不到它（§17.4）。
          checks: (ev.checks ?? []).map((one) => ({ command: String(one.command), ...(one.want === undefined ? {} : { want: String(one.want) }) })),
          // 子路径的类（可选）：一层的类可以细分。
          ...((ev.parts ?? []).length
            ? { parts: (ev.parts ?? []).map((one) => ({ dir: String(one.dir).replace(/^\/+|\/+$/gu, ""), class: one.class })) }
            : {}),
        };
        return;
  },
  "config.change": (doc, ev) => {        doc.changes.push({
          at: ev.at,
          key: ev.key,
          from: ev.from ?? null,
          to: ev.to,
          why: ev.why,
          by: ev.by ?? "user",
        });
        // The live threshold is a fact like any other. Judgments read it out of
        // this document, so the config file on disk is a mirror, not a source.
        doc.config = { ...(doc.config ?? {}), [ev.key]: ev.to };
        return;
  },
  "session.name": (doc, ev) => {
    const session = sessionOf(doc, ev);
    setName(session, { text: ev.text, at: ev.at, by: ev.by });
    return;
  },
  "goal.set": (doc, ev) => {        const session = sessionOf(doc, ev);
        if (session.goal) session.goals.push(session.goal);
        setGoal(session, ev);
        return;
  },
  "sign": (doc, ev) => {
    const session = sessionOf(doc, ev);
    // 强制签收（D9）：当事人明知还有没结清的，仍把这一期收掉——它带着标记留记录在账本上上。
    const forced = meaningOf(ev) >= MEANING.forcedSign && ev.forced === true;
    // 有着落＝交付、收下、放弃（facts/segment.mjs 的 settledStatus）：交付过就是有着落，
    // 审查是可选的，不再要求「判过」。
    const left = session.tasks.filter((one) => !settledStatus(one));
    if (!forced && left.length > 0) noway(`还有没结清的：${left.map((one) => `${one.id} ${one.status}`).join("、")}`);
    // 谁按的这一下、从哪按的：账本要读得出是人按的，还是人从命令行强的。
    setTitle(session, ev.title, ev.words);
    endBySign(session, { words: ev.words, by: ev.by, via: ev.via, at: ev.at, forced });
    closeAt(session, ev.at);
  },
  // 搁下：这一期不做了，理由留在账本上。它和签收的收场是两件事，不共用一段代码——
  // 原来这里抄了一份 sign 的分支，里面 `ev.k === "sign"` 恒假，等于一段永远走不到的代码。
  "shelve": (doc, ev) => {
    const session = sessionOf(doc, ev);
    endByShelve(session, { why: ev.why, at: ev.at });
    closeAt(session, ev.at);
  },
};
