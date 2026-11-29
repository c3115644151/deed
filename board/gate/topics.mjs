// board/gate/topics：面板上议题那两下——成立（要点统合成正文）与锁定（允许出口成任务）。
//
// 条件不成立就 demand：面板上那句话就是原因，账本一个字不多。
import { record } from "../../lib/record.mjs";
import { demand, sessionOf } from "./shared.mjs";

const findTopic = (session, id, verb) => {
  if (!id) demand("议题" + verb + "要说是哪一个");
  const topic = (session.topics ?? []).find((one) => one.id === id);
  if (!topic) demand("账本里没有议题 " + id);
  return topic;
};

const sessionFor = (doc, action) => {
  const session = sessionOf(doc, action.session ?? null);
  if (!session) demand("还没有在推进的一期");
  if (session.closeKind) demand("这一期已经结束");
  return session;
};

export const topicEstablish = (root, action) => {
  const id = String(action.topic ?? "").trim();
  return record(
    root,
    (doc) => {
      const session = sessionFor(doc, action);
      const topic = findTopic(session, id, "成立");
      if (topic.state !== "draft") demand(topic.id + " 已经" + (topic.state === "established" ? "成立" : "锁定"));
      if (!String(topic.body ?? "").trim()) demand(topic.id + " 还没有正文：先把要点统合成正文");
      return {
        k: "topic.establish", s: session.id, id: topic.id,
        body: topic.body, points: [...topic.points],
        by: "user", via: "panel",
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
      const session = sessionFor(doc, action);
      const topic = findTopic(session, id, "锁定");
      if (topic.state !== "established") demand(topic.id + " 还没成立：先按成立那一下");
      return { k: "topic.release", s: session.id, id: topic.id, by: "user", via: "panel" };
    },
    { at: action.at ?? null },
  );
};
