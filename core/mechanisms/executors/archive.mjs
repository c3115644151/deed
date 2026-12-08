// mechanisms/executors/archive: 签收/搁下之后，若 archive 开着，开一份无目标的新会话。
import { nextSessionId } from "../../facts/session.mjs";

export function archiveEvent(doc) {
  return { k: "session.open", s: null, id: nextSessionId(doc) };
}

export function decide({ doc }) {
  const id = nextSessionId(doc);
  return { id, event: { k: "session.open", s: null, id } };
}
