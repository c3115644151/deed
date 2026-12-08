// policy/segment: 段的推进——哪一段接收交付、哪一段在等、还能不能再收新条目。
import { tasksIn } from "./task.mjs";
import { awaitingVerdict } from "../facts/review.mjs";
import { landingOf } from "../facts/segment.mjs";
import { verdictStands } from "./review/stands.mjs";
import { reviewable } from "./review/gate.mjs";


export const openSegment = (session) => session?.segments.find((one) => one.closedAt === null) ?? null;

// 这一段此刻的活是不是停着（已发出的那份清单还没人回答）。停着的段不收新活：
// 新写的活自己开一段（facts/segment.mjs 的 segmentOf 是同一个判断的另一面）。
// 结论落了不算停着：通过之后追加的活仍落在这一段，它们进下一份清单。
const stuck = (session, one) => awaitingVerdict(session, one);

// 接收交付的那一段就是队列里第一个还没关闭的段；排在它后面的段已经在账本里，
// 但它们此刻不接收交付——前一段判过、关闭了，它才轮到。
// 只有清单预排的段才排队：等结论时由新活开出来的段照样接收交付（它不是在排队，
// 它是手上那批活停着、下一条活自然落进去）。
//
// 注意它回答的是"新活往哪一节里放"的老问题；"这一段此刻是什么样"（在判 / 接收交付 /
// 接收交付 / 等前面）问 stageOf——两者在"手上那批停着"时会给不同的段，那不是走散：
// 一个说"往里放活的那一节"，一个说"此刻它在等谁"。标签只认 stageOf。
export const takingSegment = (session) => {
  // 队列头上的那一段接收交付：它可能是第一次 submit 领出来的，也可能是排好的下一段
  // 在前一段关上之后接过了活。排在它后面的段只记条目，等轮到。
  return (session?.segments ?? []).find((one) => one.closedAt === null) ?? null;
};

export const queuedSegments = (session) => {
  const take = takingSegment(session);
  return (session?.segments ?? []).filter((one) => one !== take && one.closedAt === null && one.plannedAt !== null);
};



// 这一段最后一次被改动是什么时候。加一条条目也算——清单写的是一份清单，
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
