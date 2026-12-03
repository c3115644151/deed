// policy/sign/open-stop: 手上还开着的那一段为什么还不能封。
import { openSegment } from "../segment.mjs";
import { countIn } from "../task.mjs";
import { judgeReady } from "../gates/judgement.mjs";
import { reviewable } from "../review/gate.mjs";


// 段还开着就是签不了——这是签收的两条之一（另一条是每条任务都有着落）。
export const segmentStop = (session) => {
  const open = session.segments.filter((one) => one.closedAt === null);
  if (open.length === 0) return [];
  return open.map((one) => {
    const count = countIn(session, one);
    return one.id + " 还开着（还有 " + count.todo + " 条没做完）：段里每条任务都有着落，它自己就关上";
  });
};

export const openStop = (config, session) => {
  const shut = openSegment(session);
  if (!shut) return [];
  // 审查没有门了，所以这里只剩一个问题：这一段该不该有结论。有可判的东西、又没有在案结论，
  // 就说一句「没有结论」——它不挡关闭，只让签收屏上那句话是真的（§17.3）。
  if (judgeReady(session, shut))
    return [shut.id + " 审查通过了，等你判决（这一段过不过，不是审查者说了算）"];
  // 没有可判的东西（一条交付都没有、也没在案结论）时，这一句不必说。
  return reviewable(session, shut) ? [shut.id + " 还没有独立结论（审查是一个可选的工具，跳过也行）"] : [];
};
