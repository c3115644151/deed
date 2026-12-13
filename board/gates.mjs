// 人只在面板上出手：命令行那条路关掉了，因为「人按的」与「程序跑的」必须在账本上分得开：
// 面板只收本机、只收同源，落下的行写着 by 与 via:"panel"。
//
// 这一层只做一件事：按下去之后写什么。**哪一格开着、为什么关着，只问 core/policy/gates**——
// 从前它自己在这一层重算一遍（六个文件各 demand 一遍），于是同一个状态有了两份答案：
// 页面说「这一段不用审」，POST 却发得出一份没人该审的清单，冻住那一段、白占一个审查者。
import { currentSession } from "../core/mechanisms/executors/session.mjs";
import { fold } from "../core/fold.mjs";
import { JUDGEMENT_RETIRED } from "../core/events/shape.mjs";
import { gatesOf } from "../core/policy/gates.mjs";
import { queuedSegments } from "../core/policy/segment.mjs";
import { demand } from "./gate/shared.mjs";
import { reviewStart } from "./gate/review-start.mjs";
import { signGate } from "./gate/sign.mjs";
import { signGate as signJudgement } from "../core/mechanisms/executors/sign.mjs";

import { readEvents } from "../lib/store.mjs";

// 按的是哪一格 → 闸表里那一个名字写在哪。data-gate 的名字与闸表的键不同，只在页面那侧看得到，
// 这里把两者对上，别处不再另排。
const GATE = {
  "review-start": "review",
  sign: "sign",
};

const WRITE = {
  "review-start": reviewStart,
  sign: signGate,
};

// 退场的两下：面板上不再有这两个按钮，旧页面/旧书签按下来时说同一句话——
// 写侧的拒绝（core/events）用的也是这一句。
const RETIRED = new Set(["judgement", "seal"]);

export function applyGate(root, action = {}) {
  const kind = String(action.action ?? "");
  if (RETIRED.has(kind)) demand(JUDGEMENT_RETIRED);
  const write = WRITE[kind];
  if (!write) demand("面板不认这个闸：" + (kind || "（空）"));
  const doc = fold(readEvents(root));
  const session = currentSession(doc);
  const gate = gatesOf(doc, doc.config)[GATE[kind]];
  const askedSegment = String(action.segment ?? "").trim();
  const askedTopic = String(action.topic ?? "").trim();

  // 先说事实：按的那一份在不在账本里。不在就把有的那些列出来——这比
  // 「此刻不该按这一格」更接近按的人想问的那句话（段号/会话名打错是很常见的事）。
  // 批量签收（sessions 一串）：每一期各有各的闸，外层那一次判不了——
  // 交给事务里逐条 recheck。它会守住同一条规矩：签不成的那一条把话交回来，整批不写。
  const batch = Array.isArray(action.sessions) ? action.sessions.map((one) => String(one)).filter(Boolean) : [];
  if (kind === "sign" && batch.length > 0) {
    for (const id of batch)
      if (!doc.sessions.some((one) => one.id === id)) demand("账本里没有这个会话：" + id);
    // 一批里每一期各有各的一格：签过的、还差条件的，各说各的话。有一条不成，
    // 整批都不写——但要把「是哪一条挡住的」说清楚，别让人重按一遍猜。
    const shut = batch
      .map((id) => ({ id, gate: signJudgement(doc, doc.sessions.find((one) => one.id === id), doc.config) }))
      .filter((one) => !one.gate.open);
    if (shut.length > 0)
      demand(shut.map((one) => one.id + "：" + one.gate.why).join("；") +
        (shut.length === batch.length ? "。这一批都按不动" : "。有一条不成，整批没有写"));
    return write(root, { ...action, sessions: batch });
  }

  const askedSession = String(action.session ?? "").trim();
  if (askedSession && !doc.sessions.some((one) => one.id === askedSession))
    demand("账本里没有这个会话：" + askedSession + "（有的是 " + (doc.sessions.map((one) => one.id).join("、") || "（还没有）") + "）");
  if (askedSegment && !(session?.segments ?? []).some((one) => one.id === askedSegment))
    demand("账本里没有段 " + askedSegment + "（" + (session?.id ?? "（还没有在推进的一期）") + " 里的是 " +
      ((session?.segments ?? []).map((one) => one.id).join("、") || "（一个都没有）") + "）");

  // 先看按的是不是那一格。顺序有讲究：说的是另一份时，那句「它还没轮到」比
  // 「此刻那一格关着」更接近事实——按的人问的本来就是「我这一份为什么按不动」。
  if (askedSegment && askedSegment !== gate.segment) {
    const queued = queuedSegments(session ?? { segments: [] }).some((one) => one.id === askedSegment);
    if (queued) demand(askedSegment + " 排队中：" + (gate.segment ?? "（此刻没有可用的段）") + " 才是此刻可用的入口");
    demand(askedSegment + " 不是此刻能按的那一格" + (gate.segment ? "：" + gate.segment + " 才是" : "：闸表说 " + gate.why));
  }
  if (askedTopic && askedTopic !== gate.topic)
    demand(askedTopic + " 不是此刻等你确认的那一个" + (gate.topic ? "：先按 " + gate.topic : "：闸表说 " + gate.why));

  // 闸表说开着才写。关着就把它的那句话原样交回去——面板上那句话就是这个原因，
  // 账本一个字不多。两份答案从此只有一份。
  if (!gate.open) {
    if (!gate.reuse) demand(gate.why);
    // 已经有一份在手上：按第二次是把路径再报一遍，不写第二份。
    return { ok: true, said: (gate.segment ?? "") + " 已经出过清单，正在判：" + String(gate.reuse), ev: null };
  }
  // 开始审查那一格长在接收交付的那一段上：面板不写段号时照闸表补上，人不必知道它叫什么。
  // 别的几格（议题）面板按钮本来就带着议题号——那是这一步「说的是哪一份」，
  // 不能替它猜：空白就是没说清。
  if (kind === "review-start") return write(root, { ...action, segment: gate.segment ?? action.segment });
  return write(root, action);
}
