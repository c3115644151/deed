// policy/step/topics: 讨论域的两下由用户在面板上按——议题先确认成立，再确认出口。
// 都排在段的事前面：没有出口的议题不该变成任务，而等用户按的那一下不能藏在别的屏里。
const toEstablish = (session) =>
  (session.topics ?? []).find((one) => one.state === "draft" && String(one.body ?? "").trim());
const toRelease = (session) => (session.topics ?? []).find((one) => one.state === "established");
const toExport = (session) =>
  (session.topics ?? []).find((one) => one.state === "released" && !(one.exportedAt ?? null));


export const topicSeat = (session) => {
  const establish = toEstablish(session);
  if (establish) return { kind: "topic-establish", topic: establish };
  const release = toRelease(session);
  if (release) return { kind: "topic-release", topic: release };
  const exported = toExport(session);
  if (exported) return { kind: "topic-export", topic: exported };
  return null;
};
