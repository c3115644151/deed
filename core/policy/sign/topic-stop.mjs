// policy/sign/topic-stop: 讨论域还等你按的那几下——议题没出口就不该变成任务。
export const topicStop = (session) => {
  const liveTopics = (session.topics ?? []).filter((one) => one.state !== "released");
  if (liveTopics.length === 0) return [];
  return [
    `还有 ${liveTopics.length} 个议题等你确认（${liveTopics.map((one) => one.id + (one.state === "draft" ? "成立" : "出口")).join("、")}）`,
  ];
};
