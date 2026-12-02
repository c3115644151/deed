// policy/gate/write：一行要进账本之前，先过这扇门。
//
// 为什么在判断层而不是通道里：命令面与面板是两条输入，账本只有一个。
// 这扇门原来长在 cli/session/write.mjs 里，于是面板走 lib/record.mjs 时整扇门都不在——
// 两个写入口各有一套判断，任何一边加规则，另一边就少一条。
//
// 它只回答「能不能写」，不印字、不落盘；说给谁听由通道自己决定（fail / refuse）。
import { noway } from "../../facts/errors.mjs";
import { reproducible } from "../task.mjs";
import { frozenRefusal } from "./frozen.mjs";

const BOUND = "这个目录还没接 deed：先 deed init（没有审查设置的账本，读不出状态，也判不了任何一段）";

// 没接过的目录在拿锁之前就拦住：withLock 会顺手把 .deed/ 建出来，
// 而被拒的动作不该在别人的目录里留下任何痕迹（连一个空目录都不该）。
// 这一句和 writable 里那句是同一句，只是它判得更早——它问的仍是「有没有审查设置」。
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

// 项目声明了合格标准（project.checks），交付就不能只是一句话：
// 要么带着跑过的命令与它的结果，要么带着一条当场能跑出来、结果对得上的期望。
// 没声明时不拦——小项目先跑起来，比先立标准重要；标准一立，交付立刻变硬。
const evidenceRefusal = (doc, evs) => {
  const checks = doc.project?.checks ?? [];
  if (checks.length === 0) return;
  const bare = evs.filter((one) => one.k === "task.done" && !reproducible(one));
  if (bare.length === 0) return;
  noway(
    "这个项目声明了合格标准（" + checks.map((one) => one.command).join("；") + "）：交付要带着它的结果，" +
      bare.map((one) => one.id).join("、") + " 只有一句话。改成「交付：跑了什么；期望：<命令> => <要看到的话>」（记账前会真跑一遍），或者整批加 --run \"<命令>\"",
    "no-evidence",
  );
};

// 门本身：没接过的目录只能由 init 落基线（mayBind 只有 init 用）。
export const writable = (doc, evs, { mayBind = false } = {}) => {
  const binding = evs.some((one) => one.k === "config.change");
  if (!mayBind && !doc.config && !binding) noway(BOUND, "not-here");
  deliveryRefusal(evs);
  evidenceRefusal(doc, evs);
  frozenRefusal(doc, evs);
};
