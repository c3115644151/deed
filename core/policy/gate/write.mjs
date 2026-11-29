// policy/gate/write：一行要进账本之前，先过这扇门。
//
// 为什么在判断层而不是通道里：命令面与面板是两条输入，账本只有一个。
// 这扇门原来长在 cli/session/write.mjs 里，于是面板走 lib/record.mjs 时整扇门都不在——
// 两个写入口各有一套判断，任何一边加规则，另一边就少一条。
//
// 它只回答「能不能写」，不印字、不落盘；说给谁听由通道自己决定（fail / refuse）。
import { hasBody } from "../step/topics.mjs";
import { noway } from "../../facts/errors.mjs";
import { frozenRefusal } from "./frozen.mjs";

const BOUND = "这个目录还没接 deed：先 deed init（没有审查设置的账本，读不出状态，也判不了任何一段）";

// 没接过的目录在拿锁之前就拦住：withLock 会顺手把 .deed/ 建出来，
// 而被拒的动作不该在别人的目录里留下任何痕迹（连一个空目录都不该）。
// 这一句和 writable 里那句是同一句，只是它判得更早——它问的仍是「有没有审查设置」。
export const bindable = (hasDir, { mayBind = false } = {}) => {
  if (!mayBind && !hasDir) noway(BOUND, "not-here");
};

// 议题的正文不是可选项：「统合成正文」才是这条要点集群变成议题的那一刻。
// 这一句原来写在 cli/topic/create.mjs，于是改正文那条命令没校验——`--body " "` 造出有议题没正文。
// 哪几行必须带正文：面板上「确认成立」的那一行（topic.establish），以及建议题时顺手写正文的那一行。
// 空白也算没有——need() 只问在不在，问不了"是不是话"。
const topicRefusal = (evs) => {
  for (const ev of evs) {
    if (ev.k !== "topic.create" && ev.k !== "topic.establish") continue;
    if (ev.k === "topic.create" && ev.body === undefined) continue;
    if (hasBody(ev)) continue;
    noway("议题要把要点统合成正文：--body \"一段话\"（空白不算统合）", "malformed");
  }
};

// 门本身：没接过的目录只能由 init 落基线（mayBind 只有 init 用）。
export const writable = (doc, evs, { mayBind = false } = {}) => {
  const binding = evs.some((one) => one.k === "config.change");
  if (!mayBind && !doc.config && !binding) noway(BOUND, "not-here");
  topicRefusal(evs);
  frozenRefusal(doc, evs);
};
