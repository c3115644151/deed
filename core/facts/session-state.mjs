// facts/session-state.mjs：一期的目的、标题、结束与签收只从这里改。
// 名册（段、要点、议题的列表）也在这里：它们是「这一期由哪些东西组成」的事实。

export const setGoal = (session, { text, at, by, why }) => {
  session.goal = { text, at, by, why: why ?? null };
};

export const setName = (session, { text, at, by }) => {
  if (session.name) session.names.push(session.name);
  session.name = { text, at, by };
};

export const setTitle = (session, title, words) => {
  session.title = title;
  session.words = words;
};

// 签收结束这一期：留下那句原话与它从哪来。
export const endBySign = (session, { words, by, via, at, forced = false }) => {
  session.closeKind = "signed";
  // forced：人明知还有没结清的仍收掉这一期（D9）。它不是"归档"，是带着标记的签收。
  session.sign = { words, by: by ?? null, via: via ?? null, forced: Boolean(forced), at };
  session.closedAt = at;
};

// 搁下这一期：不签收，但也不再往里加活，理由写在 words 上。
export const endByShelve = (session, { why, at }) => {
  session.closeKind = "shelved";
  session.words = why;
  session.closedAt = at;
};

// 结束时间单独一处：签收与搁下都写它，而写成一行是因为它不该成为「只有某一半记得」。
export const closeAt = (session, at) => {
  session.closedAt = at;
};

export const roster = (session) => ({
  dropPoint: (one) => {
    session.points = session.points.filter((it) => it !== one);
  },
  dropTopic: (one) => {
    session.topics = session.topics.filter((it) => it !== one);
  },
  dropSegment: (one) => {
    session.segments = session.segments.filter((it) => it !== one);
  },
  keepSegments: (kept) => {
    session.segments = kept;
  },
  lessSegment: (id) => {
    session.segments = session.segments.filter((it) => it.id !== id);
  },
});
