// policy/step/topics: 讨论域的两下由用户在面板上按——议题先确认成立，再确认出口。
// 都排在段的事前面：没有出口的议题不该变成任务，而等用户按的那一下不能藏在别的屏里。
// 「统合成正文」是一句话的成立条件，不是面板的渲染细节：面板闸、渲染、下一步三处都问它。
// 原来三处各写一遍（create 拒空 / body 不校验 / 渲染只看 state），于是空白正文能造出
// 「有议题、没正文」的状态——按钮画着，按下去必拒，也没有人被告知该去补。
export const hasBody = (topic) => String(topic?.body ?? "").trim().length > 0;

const toEstablish = (session) =>
  (session.topics ?? []).find((one) => one.state === "draft" && hasBody(one));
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
