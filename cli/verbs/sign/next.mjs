// cli/verbs/sign/next.mjs：三支签收都要问同一件事——归档开着、并且确有下一期时，把它追加在同一批事件里。
import { archiveEvent } from "../../../core/mechanisms/executors/archive.mjs";
import { enabledOf } from "../../../core/mechanisms/state.mjs";

export const appendNext = (doc0, events) => {
  if (!enabledOf(doc0).has("archive")) return null;
  const next = archiveEvent(doc0);
  if (!next) return null;
  events.push(next);
  return next.id;
};
