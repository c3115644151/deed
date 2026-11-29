// policy/segment: 段的推进——哪一段收活、哪一段在等、还能不能再收新条目。
import { tasksIn } from "./task.mjs";
import { awaitingJudgement, awaitingVerdict } from "../facts/review.mjs";
import { landingOf } from "../facts/segment.mjs";
import { verdictStands } from "./review/stands.mjs";


export const openSegment = (session) => session?.segments.find((one) => one.closedAt === null) ?? null;

// 这一段此刻的活是不是停着（在等结论，或者审查过了等判决）。停着的段不收新活：
// 新写的活自己开一段（facts/segment.mjs 的 segmentOf 是同一个判断的另一面）。
const stuck = (session, one) => awaitingVerdict(session, one) || awaitingJudgement(session, one);

// 收活的那一段就是队列里第一个还没关闭的段；排在它后面的段已经在账本里，
// 但它们此刻不收活——前一段判过、关闭了，它才轮到。
// 只有清单预排的段才排队：等结论/等判决时由新活开出来的段照样收活（它不是在排队，
// 它是手上那批活停着、下一条活自然落进去）。
//
// 注意它回答的是"新活往哪一节里放"的老问题；"这一段此刻是什么样"（在判 / 等判决 /
// 收活 / 等前面）问 stageOf——两者在"手上那批停着"时会给不同的段，那不是走散：
// 一个说"往里放活的那一节"，一个说"此刻它在等谁"。标签只认 stageOf。
export const takingSegment = (session) => {
  const open = (session?.segments ?? []).filter((one) => one.closedAt === null);
  return open.find((one) => one.plannedAt === null) ?? open[0] ?? null;
};

export const queuedSegments = (session) => {
  const take = takingSegment(session);
  return (session?.segments ?? []).filter((one) => one !== take && one.closedAt === null && one.plannedAt !== null);
};

// 这一段此刻是什么样：面板上的格、状态屏的标签、清单上那句"还没轮到"，都从这里取。
// 一处定义，五处只印——同一个段在卡片上叫"在判"、在状态屏叫"清单发出去、等结论"，
// 读的人以为说的是两件事。
export const STAGE = {
  closed: "已关闭",
  judging: "在判",
  waiting: "等判决",
  stale: "要重审",
  queued: "等前面",
  sealed: "免审",
  taking: "收活",
};

export const stageOf = (session, segment, config) => {
  if (!segment) return "taking";
  if (segment.closedAt !== null) return "closed";
  if (awaitingVerdict(session, segment)) return "judging";
  if (awaitingJudgement(session, segment)) return verdictStands(session, segment) ? "waiting" : "stale";
  if (segment.verdict === "pass" && !verdictStands(session, segment)) return "stale";
  if (segment.verdict === "exempt") return "sealed";
  // 收活的那一段是「新活会落进去的那一节」，与 facts 的落点同一个判断：
  // takingSegment 回答的是清单排版用的老问题，两者在"手上那批停着"时不是同一段。
  const land = landingOf(session);
  if (land && land.id === segment.id) return "taking";
  return "queued";
};


// 一段最多放这么多条——说的只是**第一次**：最初担心的是第一份清单就被塞进几十条，
// 审查者一次读不完，判就成了走过场。所以这个数只在"这一段还没进过审查"时算数；
// 一旦出过清单，后来的活照收不误（它们进的是下一份清单，而下一份只展开要重判的）。
export const SEGMENT_MAX = 20;

export const segmentRoom = (session, segment) =>
  !(session.briefs ?? []).some((one) => one.scope === "segment" && one.segment === segment.id);


// 这一段最后一次被改动是什么时候。加一条任务也算——清单写的是一份清单，
// 清单变了，发出去那份就不再是这一段的事，结论也就回答不了它。
export const lastSegmentChange = (session, segment) => {
  const times = tasksIn(session, segment)
    .flatMap((one) => [
      one.touchedAt,
      ...one.evidence.map((proof) => proof.at),
      ...(one.undone ?? []).map((gone) => gone.at),
    ])
    .filter(Boolean)
    .sort();
  return times[times.length - 1] ?? null;
};
