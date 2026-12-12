// replay: 把账本里的一行变成"文档现在是什么"。
//
// 这里只做一件事：查表、调用。业务不在这个文件里——一个域一个 reducers/<域>.mjs，
// 一个 kind 一个函数。加一类事实＝在它的域文件里加一个函数，到这里加一行 import。
// 没有处理处的 kind 不是坏行：账本可能比程序新（见 lib/version.mjs 的说法）。

import * as talk from "./reducers/talk.mjs";
import * as decide from "./reducers/decide.mjs";
import * as topicCreate from "./reducers/topic-create.mjs";
import * as topicConfirm from "./reducers/topic-confirm.mjs";
import * as work from "./reducers/work.mjs";
import * as delivery from "./reducers/delivery.mjs";
import * as undo from "./reducers/undo.mjs";
import * as claim from "./reducers/claim.mjs";
import * as brief from "./reducers/brief.mjs";
import * as verdict from "./reducers/verdict.mjs";
import * as segment from "./reducers/segment.mjs";
import * as session from "./reducers/session.mjs";
import * as roadmap from "./reducers/roadmap.mjs";
import * as mechanism from "./reducers/mechanism.mjs";
import * as legacy from "./reducers/legacy.mjs";
import { settleSegments } from "../facts/segment.mjs";
import { settlePhases } from "../facts/roadmap.mjs";
import { MEANING, meaningOf } from "../events/index.mjs";

const REGISTRY = new Map(
  Object.entries({
    ...talk.HANDLERS, ...decide.HANDLERS, ...topicCreate.HANDLERS, ...topicConfirm.HANDLERS, ...work.HANDLERS,
    ...delivery.HANDLERS, ...undo.HANDLERS, ...claim.HANDLERS, ...brief.HANDLERS, ...verdict.HANDLERS, ...segment.HANDLERS,
    ...session.HANDLERS, ...roadmap.HANDLERS, ...mechanism.HANDLERS, ...legacy.HANDLERS,
  }),
);

export const kinds = () => [...REGISTRY.keys()];

// 处理过就返回 true；没处理过的由调用方决定那意味着什么（fold 会抛 UnknownKindError）。
export function reduce(kind, doc, ev) {
  const handle = REGISTRY.get(kind);
  if (!handle) return false;
  handle(doc, ev);
  // 含义第 50 版起，段关不关不记在任何一行里：它由这一段此刻还有没有活挂着决定。
  // 更早的行按当时的样子读——那时段的关闭跟着「封存 / 判决」这两个事件走，
  // 拿今天的规矩重排旧账本，会把当年落进下一段的活算到别处去。
  if (meaningOf(ev) >= MEANING.autoClose) for (const session of doc.sessions) settleSegments(session);
  // 计划段是容器：它的 active/done 只由挂在下面的期算，不由某条事件写。
  settlePhases(doc);
  return true;
}
