// cli/submit/subject.mjs
// 这一行指的是哪一条。这份文件只回答一个问题：清单上的这一行，在账本里是哪条条目，
// 它现在叫什么、该排第几；勾上了却没编号、写了账本里没有的号，都在这里拒。
//
// 纯的：标题与位置是清单与账本比出来的，不读盘。
import { refuse } from "./refusal.mjs";

export const identify = (ctx, item) => {
  const { one, known, mentioned } = ctx;
  if (item.box === "x" && !item.id)
    refuse(
      "勾上了却没有编号：一次 submit 不能既新增又交付——先把条目写成 - [?] 标题 加一行 标准：，" +
        "submit 一次，做完再回来勾上交",
    );
  const task = known.get(item.id);
  if (!task)
    refuse(item.id + " 账本里没有：新条目写成 - [?] 标题（submit 时领号），已有条目照抄账本上的号");
  mentioned.add(item.id);
  // 标题是能改的：把黑话换成人话，落一条 task.title，旧说法留在账本历史里。
  // 标准不能改：做法变了就新开一条，旧的说清为什么不做了。
  if (item.title && item.title !== task.title) ctx.specs.push({ k: "task.title", s: one.id, id: item.id, title: item.title });
  // 位置不再是账本里的事实：顺序就是清单的行序（谁先做由那份文件回答）。
  // 账本只记「这条活是什么、交了什么」，不记「它排第几」——挪一行是排版，不是决定。
  return task;
};
