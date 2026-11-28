// cli/submit/subject.mjs
// 这一行指的是哪一条。这份文件只回答一个问题：清单上的这一行，在账本里是哪条任务，
// 它现在叫什么、该排第几；勾上了却没编号、写了账本里没有的号，都在这里拒。
//
// 纯的：标题与位置是清单与账本比出来的，不读盘。
import { refuse } from "./refusal.mjs";

export const identify = (ctx, item) => {
  const { one, known, mentioned } = ctx;
  if (item.box === "x" && !item.id)
    refuse(
      "第 " + item.at + " 行勾上了却没有编号：一次 submit 不能既新增又交付——先把条目写成任务，做完再勾上交",
    );
  const task = known.get(item.id);
  if (!task) refuse("第 " + item.at + " 行的 " + item.id + " 账本里没有：新条目写成 - ? 标题，submit 时领号");
  mentioned.add(item.id);
  // 标题是能改的：把黑话换成人话，落一条 task.title，旧说法留在账本历史里。
  // 标准不能改：做法变了就新开一条，旧的说清为什么不做了。
  if (item.title && item.title !== task.title) ctx.specs.push({ k: "task.title", s: one.id, id: item.id, title: item.title });
  // 位置是能改的：把行挪个地方再 submit，就落一条 task.order。
  // 位置在段内算，不跨段——同段里谁先做是一件事，跨段是另一件事。
  // 已封存的段里的条目不再改：那一段的事实已经定下来了，事后重排只是噪音。
  const home = one.segments.find((seg) => seg.id === task.segment);
  const wanted = home && home.closedAt === null ? (ctx.planOf.get(task.segment)?.assigned.get(item.id) ?? null) : null;
  if (wanted !== null && wanted !== (task.order ?? null)) ctx.specs.push({ k: "task.order", s: one.id, id: item.id, order: wanted });
  return task;
};
