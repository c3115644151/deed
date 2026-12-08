// facts/segment: 段的事实——哪一段在接收交付、这一段还收不收新条目、活都着落了没有。
// 纯函数：doc/session/segment 进，值出。
import { roster } from "./session-state.mjs";
import { MEANING } from "../events/index.mjs";
import { noway } from "./errors.mjs";
import { mustFind } from "./lookup.mjs";
import { awaitingVerdict } from "./review.mjs";

export const segmentById = (session, id) => mustFind(session.segments, id, "段");

// 「下一条活会落进哪一段」——只读版：不建段。已发出的那份清单还没人回答时是新开的那一段，
// 不然就是接收交付的那一段。标签（stageOf）与清单排版读它，账本重放读 segmentOf。
export const landingOf = (session) => {
  const open = (session?.segments ?? []).filter((one) => one.closedAt === null);
  // 队列头上的那一段：它与 policy/segment.mjs 的 takingSegment 是同一个判断。
  const pick = open[0] ?? null;
  if (!pick) return null;
  // 等结论时落点是一个**还没开的**段：segmentOf 会 newSegment，这里没有现成的段可报——null。
  // 结论落过不算停着：那一段照收新活。
  const stuck = awaitingVerdict(session, pick);
  // （上一版在这里返回"除它以外最后一个开着段"，那与 segmentOf 不一样：它把预排的那一段
  // 也说成接收交付，于是屏上说 S01.2 接收交付、写闸按 queue 拒 S01.2 的交付。）
  return stuck ? null : pick;
};

export function segmentOf(session, at, v = 1) {
  settle(session);
  const open = session.segments.filter((one) => one.closedAt === null);
  // 清单排过段以后，新活落在接收交付的那一段（排队中的段只由清单往里放）；
  // 没排过段时按旧规则：落在最末那个未关闭段。
  // 含义第 50 版起，新活落在队列头上的那一段（排过段的也是它：轮到它了，它就接收交付）。
  // 更早的行按当时的写法读：那时没有在接收交付的段时，新活落在第一个开着的段——
  // 重放旧账本要找的是当年那个格子。
  const planned = open.some((one) => one.plannedAt !== null);
  const last =
    v >= MEANING.autoClose
      ? open[0] ?? null
      : planned
        ? open.find((one) => one.plannedAt === null) ?? open[0] ?? null
        : open.at(-1) ?? null;
  if (!last) return nextSegment(session, at);
  // 结论落过不再等谁点头：通过之后追加的活仍落在这一段，它们进下一份清单。
  // 只有「已发出的那份清单还没人回答」时才另开一段——审查者正在读的字节不能换。
  const waiting = awaitingVerdict(session, last);
  if (v < 11 || !waiting) return last;
  // 等结论时新写的活自己开一段。
  return nextSegment(session, at, true);
}

// 条目碰过哪些路径、各多大，只由还在的交付说得算。交付退回（撤回，或者审查者点名
// 重做把那条交付清掉）之后，它碰过的字节就不再是这段工作的性质；所以每动一次交付
// 就重算一遍，不靠逐条加减——加减漏一处，这一段的范围就会拿着一批已经不存在的工作说话。

export function nextSegment(session, at, carried = false) {
  // 号由已有的段推出来（最大号 +1）：旧账本里段号就是按这个走的，重放才落到同一段。
  const top = session.segments.reduce((max, one) => Math.max(max, Number(one.id.split(".").pop()) || 0), 0);
  const segment = {
    carried,
    id: `${session.id}.${top + 1}`,
    openedAt: at,
    closedAt: null,
    plannedAt: null,
    verdict: null,
    judgedAt: null,
    reviewAt: null,
    reviewBy: null,
    sealedBy: null,
    sealedWhy: null,
  };
  session.segments.push(segment);
  return segment;
}

// 这一段已发出的那份清单还没人回答，它就是"{等结论}"的状态：新活不再往里放，自己开下一段。
// 决定是否接收交付的地方必须在这一层——只在 submit 里挡，重放出来的段仍会多出一条条目。
// 这一段已发出的那份清单还没人回答：它就是等结论的样子。清单里写新条目时也要问同一句
// ——新条目落不落进这一段，只由这里说得算。

// 空着的"下一段"不是一个段：它是某次改段开出来又没接住活的格子，留着会让下一条新活
// 落进一个谁也没打算做的段。

export const settle = (session) => {
  const kept = session.segments.filter(
    (one) =>
      // 清单排过的那一段即使还空着也算数；自己开出来的空格子不算——它会让下一条活
      // 落进一个谁也没打算做的段。
      !(one.plannedAt === null && one.closedAt === null && one.verdict === null) ||
      session.tasks.some((task) => task.segment === one.id) ||
      session.briefs.some((brief) => brief.segment === one.id),
  );
  roster(session).keepSegments(kept);
};

// 这条判断从账本含义第 11 版起生效，之前的行按当时的样子重放：
// 老账本里没有这个规矩，拿今天的规矩重排，会把这些行里写死的段号（比如一次打回说
// 「T8 退回 S01.1」）判成坏账——整本账再也重放不动，而那并不是当初写错。

export const sealed = (segment) => segment.closedAt !== null;

// 段的关闭不由谁下令：它从「这一段里的活有没有着落」自己长出来（D54）。
// 一条条目有着落＝已交付、已收下、已放弃；还挂着一条（未做、延后）这一段就开着。
// 所以不需要「谁来关这一段」这条命令，也不需要谁在两种结局之间分工——
// 每一次重放都按当时的条目重算一遍，关得早关得晚都只是账本现在长什么样。
const SETTLED = new Set(["done", "accepted", "dropped"]);

// 一条条目有着落＝已交付、已收下、已放弃。段的关闭与签收的门问的是同一句。
export const settledStatus = (task) => SETTLED.has(task.status);

// 这一段此刻是不是已经由活算清了。今天的行一进来 settleSegments 就会把 closedAt 写上；
// 旧账本里的段要等下一条今天的行才重算，所以在读到它之前，用同一条规则回答「关了没有」。
export const settledSegment = (session, segment) => {
  if (!segment) return false;
  const mine = session.tasks.filter((one) => one.segment === segment.id);
  return mine.length > 0 && mine.every(settledStatus);
};

export const settleSegments = (session) => {
  for (const segment of session.segments) {
    const mine = session.tasks.filter((one) => one.segment === segment.id);
    const left = mine.filter((one) => !settledStatus(one));
    // 一条都没有的段不算关：它是清单排下的格子或者一次改段留下的空位。
    segment.closedAt = mine.length > 0 && left.length === 0
      ? mine.reduce((last, one) => (one.touchedAt > last ? one.touchedAt : last), "")
      : null;
  }
};


// A sealed segment is settled history: only a rework reopens it, so a stray
// write cannot leave work stranded inside a segment nobody will judge again.

// 段关着不挡改写：关不关是「这一段还有没有活挂着」算出来的一个当下状态（D54），
// 不是一把锁。它只决定两件事：新活落在哪一段、交付能不能往这里加（submit 的接收交付判断）。
// 一条已经算清的活改个标题，不会让这段重新成为没干完的活——所以这里只交出段本身。
export function editable(session, task, { fate = false } = {}) {
  return segmentById(session, task.segment);
}

// 审查是一条条落的：review.log 里的 results 记着每条被判成什么。
// 重审时"已经判过、之后没动过"的条目不该再判一遍——那是把别人的工作重做，
// 也让同一条标准在两处留下两个可以改的说法。

