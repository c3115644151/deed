// board/gate/topics：面板上议题那两下——成立（要点统合成正文）与锁定（允许出口成任务）。
//
// 「哪一条议题等着成立、哪一条等着锁定」在 core/policy/gates（成立那一定的还有
// 「有没有正文」这一句）；闸表关着时 applyGate 把它的原话交回去。这里只写这一行。
import { record } from "../../lib/record.mjs";
import { gatesOf } from "../../core/policy/gates.mjs";
import { recheck, sessionOf } from "./shared.mjs";

const topicIn = (session, id) => (session.topics ?? []).find((one) => one.id === id);

export const topicEstablish = (root, action) => {
  const id = String(action.topic ?? "").trim();
  return record(
    root,
    (doc) => {
      const session = sessionOf(doc, action.session ?? null);
      // 锁里再问一次：成立要有正文、出口要有成立——两条在这段时间里可能变了。
      recheck(doc, (one) => gatesOf(one, one.config).topicEstablish, null);
      const topic = topicIn(session, id);
      return {
        k: "topic.establish",
        s: session.id,
        id,
        body: topic.body,
        points: [...topic.points],
        by: "user",
        via: "panel",
      };
    },
    { at: action.at ?? null },
  );
};

export const topicRelease = (root, action) => {
  const id = String(action.topic ?? "").trim();
  return record(
    root,
    (doc) => {
      const session = sessionOf(doc, action.session ?? null);
      recheck(doc, (one) => gatesOf(one, one.config).topicRelease, null);
      return { k: "topic.release", s: session.id, id, by: "user", via: "panel" };
    },
    { at: action.at ?? null },
  );
};
