// topic 域（创建）：改正文或新建议题——议题号、替换哪一份正文、统合哪些要点。
// 纯重放：doc 与 ev 进，改 doc；不读盘、不看时钟。
import { roster } from "../../facts/session-state.mjs";
import { absorb } from "../../facts/topic-state.mjs";
import { noway } from "../../facts/errors.mjs";
import { sessionOf } from "../../facts/session-of.mjs";
import { taken } from "../../facts/session.mjs";

export const HANDLERS = {
  "topic.create": (doc, ev) => {        const session = sessionOf(doc, ev);
        const source = ev.replaces ? session.topics.find((one) => one.id === ev.replaces) : null;
        if (ev.replaces && !source) noway(`账本里没有议题 ${ev.replaces}：改正文要点名已有的议题`, "not-here");
        if (source && source.state === "released") noway(`议题 ${source.id} 已经锁定出口：正文不往回改`, "twice");
        if (!source && taken(session, ev.id)) noway(`这个会话里已经有 ${ev.id} 了`, "twice");
        if (!/^I\d+$/u.test(String(ev.id))) noway(`议题号要写成 I1：${ev.id}`, "malformed");
        session.ids.add(ev.id);
        if (source) roster(session).dropTopic(source);
        const listed = ev.points ?? [];
        for (const id of listed) {
          const point = session.points.find((one) => one.id === id);
          if (!point) noway(`账本里没有要点 ${id}：议题不能统合不存在的句子`, "not-here");
          if (point.absorbedBy && point.absorbedBy !== ev.id) noway(`要点 ${id} 已经被 ${point.absorbedBy} 收编：同一句不能统合两次`);
        }
        // 成立到出口之间仍在讨论：改正文保留已成立的状态，不把它打回草稿。
        session.topics.push({
          id: ev.id, title: ev.title, body: ev.body ?? "", at: ev.at, by: ev.by ?? null,
          state: source?.state ?? "draft", points: [...listed],
          establishedAt: source?.establishedAt ?? null, establishedBy: source?.establishedBy ?? null,
          releasedAt: source?.releasedAt ?? null, releasedBy: source?.releasedBy ?? null,
          exportedAt: source?.exportedAt ?? null, exported: source?.exported ?? [],
          // 「等你确认」是这个议题自己的属性：改正文时保留，新建议题时按这一行写。
          hold: source ? Boolean(source.hold) : Boolean(ev.hold),
        });
        // 已成立的议题：新收编进来的要点直接算它的历史来源，不再散在活跃清单。
        if (source?.state === "established")
          for (const id of listed) {
            const point = session.points.find((one) => one.id === id);
            if (point) absorb(point, ev.id);
          }
        return;
  },
};
