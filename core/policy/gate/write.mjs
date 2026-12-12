// policy/gate/write：一行要进账本之前，先过这扇门。
//
// 为什么在判断层而不是通道里：命令面与面板是两条输入，账本只有一个。
// 这扇门原来长在 cli/session/write.mjs 里，于是面板走 lib/record.mjs 时整扇门都不在——
// 两个写入口各有一套判断，任何一边加规则，另一边就少一条。
//
// 它只回答「能不能写」，不印字、不写入账本；说给谁听由通道自己决定（fail / refuse）。
import { noway } from "../../facts/errors.mjs";
import { segmentRefusal } from "../claim.mjs";

const BOUND = "这个目录还没接 deed：先 deed init（没有设置基线的账本，读不出状态，也判不了任何一段）";

// 没接过的目录在拿锁之前就拦住：withLock 会同时把 .deed/ 建出来，
// 而被拒的动作不该在别人的目录里留下任何痕迹（连一个空目录都不该）。
// 这一句和 writable 里那句是同一句，只是它判得更早——它问的仍是「有没有设置基线」。
export const bindable = (hasDir, { mayBind = false } = {}) => {
  if (!mayBind && !hasDir) noway(BOUND, "not-here");
};

// 一次只交一条：一次 submit 只量了一次差，两条交付写进账本只能共用同一份「改了什么」，
// 读账本的人再也分不出哪一处改动属于哪一条。这条规矩原来只写在 cli/submit/finish.mjs 里——
// 只绑住那一个写者：手写一行、面板、将来的适配器都绕得过去。
const deliveryRefusal = (evs) => {
  const dones = evs.filter((one) => one.k === "task.done");
  if (dones.length < 2) return;
  noway(
    "这一批有 " + dones.length + " 条交付（" + dones.map((one) => one.id).join("、") + "）：一次只交一条——" +
      "先交此刻在做的那一条，写完 交付： 提交一次，再做下一条。账本一个字都没动",
    "too-many",
  );
};

// 领活与交付也要守段的边界：段是执行与审查的单位，排在后面的段还没有接过活。
// 这条和 submit 的接收交付判断是同一句（policy/claim.mjs），不是第二套规则。
const segmentRefusalIn = (doc, evs) => {
  for (const ev of evs) {
    if (ev.k !== "task.claim" && ev.k !== "task.done") continue;
    const session = doc.sessions.find((one) => one.id === ev.s);
    if (!session) continue;
    const task = session.tasks.find((one) => one.id === ev.id);
    if (!task) continue;
    const why = segmentRefusal(session, task);
    if (why) noway(why, "not-now");
  }
};

// 门本身：没接过的目录只能由 init 落基线（mayBind 只有 init 用）。
export const writable = (doc, evs, { mayBind = false } = {}) => {
  const binding = evs.some((one) => one.k === "config.change");
  if (!mayBind && !doc.config && !binding) noway(BOUND, "not-here");
  deliveryRefusal(evs);
  segmentRefusalIn(doc, evs);
};
