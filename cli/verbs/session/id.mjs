// cli/verbs/session/id.mjs：号长什么样（S01 这种自己就能定位一份档案），以及「这一份是谁」。
import { sessionById } from "../../../core/mechanisms/executors/session.mjs";
import { targetSession } from "../../session.mjs";

export const ID = /^S\d+$/u;

// 头一个词是号就按号取；不是号就按 --session（或焦点）取。改名与聚焦问的是同一个问题。
export const pick = (doc, head, flags) => (ID.test(head) ? sessionById(doc, head) : targetSession(doc, flags));
