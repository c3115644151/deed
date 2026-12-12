// mechanisms/executors/archive: 签收/搁下之后，若 archive 开着，开一份无目标的新会话。
// 有整体计划时它不自动开期：下一期继续同一计划段还是结束它，是计划决定，不该由归档替。
import { nextSessionId } from "../../facts/session.mjs";

export function archiveEvent(doc) {
  if (doc.roadmap) return null;
  return { k: "session.open", s: null, id: nextSessionId(doc) };
}

export function decide({ doc }) {
  const id = nextSessionId(doc);
  const event = archiveEvent(doc);
  return event ? { id, event } : null;
}
