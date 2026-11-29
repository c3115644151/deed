// policy/gates：人该在哪儿出手——哪一格开着、为什么关着。
//
// 这是一条判断，不属于面板：页面、面板闸、测试都问这一处（走散过一次：规则说能按、页面上没按钮）。
// 它只读文档、只回答，不写盘、不印字——按下去之后写什么，是 board/gate/* 的事。
// 每一格一个文件：加一种「人该按的地方」就加一个文件，再在这张表里排一行。
import { judgementGate } from "./gates/judgement.mjs";
import { periodGate } from "./gates/period.mjs";
import { reviewGate } from "./gates/review.mjs";
import { signGate } from "./gates/sign.mjs";
import { sessionOf } from "./gates/shared.mjs";
import { topicGates } from "./gates/topics.mjs";

export function gatesOf(doc, config = doc.config) {
  const session = sessionOf(doc, null);
  const topics = topicGates(session);
  return {
    review: reviewGate(doc, session),
    periodReview: periodGate(doc, session),
    sign: signGate(doc, session, config),
    judgement: judgementGate(session),
    topicEstablish: topics.establish,
    topicRelease: topics.release,
  };
}
