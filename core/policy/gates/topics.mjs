// policy/gates/topics：讨论域的两下——议题先确认成立，再确认出口。
// 「有没有正文」问 hasBody 那一句（判断层只此一处），页面不再自己看 state。
import { hasBody } from "../step/topics.mjs";

export const topicGates = (session) => {
  const topics = session ? (session.topics ?? []) : [];
  const establish = topics.find((one) => one.state === "draft" && hasBody(one));
  const release = topics.find((one) => one.state === "established");
  return {
    establish: establish
      ? { open: true, why: "", topic: establish.id, title: establish.title, body: establish.body }
      : { open: false, why: topics.some((one) => one.state === "draft") ? "议题还没有正文：先统合要点" : "没有等你确认成立的议题" },
    release: release
      ? { open: true, why: "", topic: release.id, title: release.title }
      : { open: false, why: "没有等你确认出口的议题" },
  };
};
