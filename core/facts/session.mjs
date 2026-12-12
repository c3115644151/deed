// facts/session: 一期（session）里的事实——谁开了它、它的原文、它手上有什么。
// 纯函数：doc/session 进，值出；不读盘、不看时钟。
// focus：现在聚焦的是哪一份档案（全局账本里的一条事实）。同时只有一个，写动作只落在它上面。
export const blank = () => ({ v: 1, sessions: [], changes: [], config: null, project: null, roadmap: null, focus: null, mechanisms: {} });

export const lastSession = (doc) => doc.sessions[doc.sessions.length - 1] ?? null;

export const sessionById = (doc, id) => (id ? doc.sessions.find((one) => one.id === id) ?? null : null);

// 没有焦点行时退到最后一份：旧账本（没有 session.new／focus）照读。
export const focusedOf = (doc) => sessionById(doc, doc.focus) ?? lastSession(doc);

// 下一个编号：由账本给（§4 第 7 条），不由进程各自数。
export const nextSessionId = (doc) => `S${String(doc.sessions.length + 1).padStart(2, "0")}`;

export function newSession(doc, at, own = null, id = null, phase = null) {
  const session = {
    id: id ?? nextSessionId(doc),
    openedAt: at,
    // 这一期在哪个计划段里工作。没有 roadmap 的旧工作区是 null。
    phase: phase ?? null,
    // 主人：发起这一期的那个客户端会话的号。由客户端层给（D67），不由 agent 自述名字。
    own: own ?? null,
    closedAt: null,
    closeKind: null,
    title: null,
    words: null,
    // 原文的两半：turns 是人说的，replies 是我说的。两边都不参与规则。
    turns: [],
    replies: [],
    goal: null,
    goals: [],
    // 名字：档案靠它被检索。开一期时没有名字（列表里用编号顶着），讨论结束、计划定下来那一刻改成一句话名，
    // 签收时人可以再改一次；每一次旧名都留在 names 里。
    name: null,
    names: [],
    tasks: [],
    asks: [],
    // 讨论域：原文在 turns / replies。四格（主线、已定、未定、已否）退场了，产物换成
    // 速记与计划文档；四个字段与 points / topics 一样只留作旧账本的读取方式，不再产生新的。
    points: [],
    topics: [],
    main: null,
    decided: [],
    opens: [],
    rejects: [],
    briefs: [],
    reviews: [],
  // 执行者对某一条判定说的那句解释：与判定分开存，判定不会被它改。
  rebuts: [],
    segments: [],
  };
  // Ids already taken in this period. Kept off the enumerable shape: it is an
  // index, not a fact about the period, and must not leak into the document.
  Object.defineProperty(session, "ids", { value: new Set(), enumerable: false });
  doc.sessions.push(session);
  return session;
}

export const taken = (session, id) => session.ids.has(id);

// 老行没有 own：第一期的那一轮可能在适配器接上之前就记下了。这一片状态只有一个写者，
// 所以补写也在这里——开一期的规矩在 session-open.mjs，它只调用这个。
export const adoptOwn = (session, ev) => {
  if (session.own === null && typeof ev.own === "string" && ev.own !== "") session.own = ev.own;
};

// 一行落在哪一期，问 facts/session-of.mjs（点名的那期还活着没有）；没有点名时
// 要不要自己开一期，问 facts/session-open.mjs。这里只管这一期长什么样。

// A segment opens itself when something first lands in it: it is a view reset
// after a verdict, not a thing anyone schedules. 新活落进最新那个开段：一段送审之后
// 还在等结论，它不再收东西，改到下一段的条目和新写的条目都往下走。
