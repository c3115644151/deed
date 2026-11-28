// topic 域（两次确认）：人先按成立（正文成文），再按出口（锁定之后才能变成条目）。
// 纯重放：doc 与 ev 进，改 doc；不读盘、不看时钟。
import { noway } from "../../facts/errors.mjs";
import { sessionOf } from "../../facts/session.mjs";

export const HANDLERS = {
  "topic.establish": (doc, ev) => {        const session = sessionOf(doc, ev);
        const topic = session.topics.find((one) => one.id === ev.id);
        if (!topic) noway(`账本里没有议题 ${ev.id}`);
        if (topic.state !== "draft") noway(`议题 ${topic.id} 已经${topic.state === "established" ? "成立" : "锁定"}：账本不往回改`);
        const named = ev.points ?? topic.points;
        for (const id of named) {
          const point = session.points.find((one) => one.id === id);
          if (!point) noway(`账本里没有要点 ${id}`);
          if (point.absorbedBy && point.absorbedBy !== topic.id)
            noway(`要点 ${id} 已经被 ${point.absorbedBy} 收编：不能重复收编`);
        }
        // 正文从账本里带过来：面板按的是同一份草稿，不能让页面上另写一份成文。
        if (!String(ev.body ?? topic.body).trim()) noway(`议题 ${topic.id} 还没有正文：统合后的正文要先写下来`);
        topic.body = String(ev.body ?? topic.body);
        topic.state = "established";
        topic.establishedAt = ev.at;
        topic.establishedBy = ev.by ?? null;
        topic.points = [...new Set([...topic.points, ...named])];
        for (const id of topic.points) {
          const point = session.points.find((one) => one.id === id);
          if (point) { point.absorbedBy = topic.id; point.topic = topic.id; }
        }
        return;
  },
  "topic.release": (doc, ev) => {        const session = sessionOf(doc, ev);
        const topic = session.topics.find((one) => one.id === ev.id);
        if (!topic) noway(`账本里没有议题 ${ev.id}`);
        if (topic.state !== "established") noway(`议题 ${topic.id} 还没成立：先按成立那一下`);
        topic.state = "released";
        topic.releasedAt = ev.at;
        topic.releasedBy = ev.by ?? null;
        return;
  },
};
