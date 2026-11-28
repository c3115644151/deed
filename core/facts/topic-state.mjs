// facts/topic-state.mjs：议题与要点的状态只从这里改。
// 议题有两次确认（成立、出口），要点会被议题收编——这两件事改的是同一片字段，放一处才答得出「它现在是什么」。

export const setBody = (topic, body, points) => {
  topic.body = body;
  topic.points = points;
};

// 成立时：正文定下、要点并进来（同一条只留一次）。
export const establishWith = (topic, { body, points, at, by }) => {
  topic.body = String(body ?? topic.body);
  topic.points = [...new Set([...topic.points, ...points])];
  topic.state = "established";
  topic.establishedAt = at;
  topic.establishedBy = by ?? null;
};

export const establish = (topic, at, by) => {
  topic.state = "established";
  topic.establishedAt = at;
  topic.establishedBy = by;
};

export const release = (topic, at, by) => {
  topic.state = "released";
  topic.releasedAt = at;
  topic.releasedBy = by;
};

// 要点被议题收编：记下归到哪一条，以及它原来挂在哪个议题上。
export const absorb = (point, topicId) => {
  point.absorbedBy = topicId;
  point.topic = topicId;
};

export const attach = (topic, pointId) => {
  topic.points = [...new Set([...topic.points, pointId])];
};

// 议题出口过：记下它是哪一条任务出口的（同一条只记第一次的时间）。
export const exportTo = (topic, taskId, at) => {
  topic.exportedAt = topic.exportedAt ?? at;
  topic.exported = [...(topic.exported ?? []), taskId];
};

// 要点被别的议题收编：从这条议题的要点表里去掉它（同一条不能挂在两个议题下）。
export const detachPoint = (topic, pointId) => {
  topic.points = topic.points.filter((one) => one !== pointId);
};
