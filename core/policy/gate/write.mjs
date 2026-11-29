// policy/gate/write：一行要进账本之前，先过这扇门。
//
// 为什么在判断层而不是通道里：命令面与面板是两条输入，账本只有一个。
// 这扇门原来长在 cli/session/write.mjs 里，于是面板走 lib/record.mjs 时整扇门都不在——
// 两个写入口各有一套判断，任何一边加规则，另一边就少一条。
//
// 它只回答「能不能写」，不印字、不落盘；说给谁听由通道自己决定（fail / refuse）。
import { noway } from "../../facts/errors.mjs";
import { currentSession, sessionById } from "../session.mjs";
import { onTheSheet } from "../../facts/sheet.mjs";

const BOUND = "这个目录还没接 deed：先 deed init（没有审查设置的账本，读不出状态，也判不了任何一段）";

// 冻结管的是「手上那一份清单里列的条目」：审查者正在读的字节不许在他眼下换掉。
// 撤回放弃、撤回一条改到下一段是记录层面的事——只有撤回/重交一条交付才换得掉文件。
const frozenRefusal = (doc, evs) => {
  for (const ev of evs) {
    if (ev.k !== "task.done" && ev.k !== "task.undo") continue;
    const session = ev.s ? sessionById(doc, ev.s) : currentSession(doc);
    const task = session?.tasks.find((one) => one.id === ev.id);
    if (!task) continue;
    if (ev.k === "task.undo" && task.status !== "done" && task.status !== "accepted") continue;
    const home = session.segments.find((one) => one.id === task.segment);
    const take =
      session.segments.find((one) => one.closedAt === null && one.plannedAt === null) ??
      session.segments.find((one) => one.closedAt === null) ??
      null;
    if (home && home.plannedAt !== null && home.closedAt === null && take && take.id !== home.id)
      noway(
        task.segment + " 还没轮到（现在收活的是 " + take.id + "）：清单预排的那一段只记条目，前面这段判过、关闭之后它才接过活",
        "not-now",
      );
    if (!onTheSheet(session, task.segment, task.id)) continue;
    const waiting = home && home.verdict === "pass" && home.closedAt === null;
    noway(
      waiting
        ? task.segment + " 审查通过了、等你判决：这一段先冻着，判过之后才收新的交付（判决在面板上按）"
        : ev.k === "task.done"
          ? task.segment + " 的清单已经发出去、还没人回答：这一段在审，不能交付（要改先把清单撤回：deed review --segment " + task.segment + " --withdraw --why \"…\"）"
          : task.segment + " 在审：撤回交付会换掉审查者手上那两份文件，等结论或先撤回清单",
      "not-now",
    );
  }
};

// 没接过的目录在拿锁之前就拦住：withLock 会顺手把 .deed/ 建出来，
// 而被拒的动作不该在别人的目录里留下任何痕迹（连一个空目录都不该）。
// 这一句和 writable 里那句是同一句，只是它判得更早——它问的仍是「有没有审查设置」。
export const bindable = (hasDir, { mayBind = false } = {}) => {
  if (!mayBind && !hasDir) noway(BOUND, "not-here");
};

// 门本身：没接过的目录只能由 init 落基线（mayBind 只有 init 用）。
export const writable = (doc, evs, { mayBind = false } = {}) => {
  const binding = evs.some((one) => one.k === "config.change");
  if (!mayBind && !doc.config && !binding) noway(BOUND, "not-here");
  frozenRefusal(doc, evs);
};
