// 人只在面板上出手：命令行那条路关掉了，因为「人按的」与「程序跑的」必须在账本上分得开：
// 面板只收本机、只收同源，落下的行写着 by 与 via:"panel"。
//
// 这一层只做一件事：按下去之后写什么。**哪一格开着、为什么关着，只问 core/policy/gates**——
// 从前它自己在这一层重算一遍（六个文件各 demand 一遍），于是同一个状态有了两份答案：
// 页面说「这一段不用审」，POST 却发得出一份没人该审的清单，冻住那一段、白占一个审查者。
import { fold } from "../core/fold.mjs";
import { gatesOf } from "../core/policy/gates.mjs";
import { queuedSegments } from "../core/policy/segment.mjs";
import { judgementGate } from "./gate/judgement.mjs";
import { periodReview } from "./gate/period-review.mjs";
import { reviewStart } from "./gate/review-start.mjs";
import { signGate } from "./gate/sign.mjs";
import { topicEstablish, topicRelease } from "./gate/topics.mjs";
import { readEvents } from "../lib/store.mjs";

const demand = (text) => {
  const error = new Error(text);
  error.isGateRefusal = true;
  throw error;
};

// 按的是哪一格 → 闸表里那一个名字写在哪。data-gate 的名字与闸表的键不同，只在页面那侧看得到，
// 这里把两者对上，别处不再另排。
const GATE = {
  "review-start": "review",
  "period-review": "periodReview",
  sign: "sign",
  judgement: "judgement",
  "topic-establish": "topicEstablish",
  "topic-release": "topicRelease",
};

const WRITE = {
  "review-start": reviewStart,
  "period-review": periodReview,
  sign: signGate,
  judgement: judgementGate,
  "topic-establish": topicEstablish,
  "topic-release": topicRelease,
};

export function applyGate(root, action = {}) {
  const kind = String(action.action ?? "");
  const write = WRITE[kind];
  if (!write) demand("面板不认这个闸：" + (kind || "（空）"));
  const doc = fold(readEvents(root));
  const session = doc.sessions.at(-1) ?? null;
  const gate = gatesOf(doc, doc.config)[GATE[kind]];
  const askedSegment = String(action.segment ?? "").trim();
  const askedTopic = String(action.topic ?? "").trim();

  // 先说事实：按的那一份在不在账本里。不在就把有的那些列出来——这比
  // 「此刻不该按这一格」更接近按的人想问的那句话（段号/会话名打错是很常见的事）。
  const askedSession = String(action.session ?? "").trim();
  if (askedSession && !doc.sessions.some((one) => one.id === askedSession))
    demand("账本里没有这个会话：" + askedSession + "（有的是 " + (doc.sessions.map((one) => one.id).join("、") || "（还没有）") + "）");
  if (askedSegment && !(session?.segments ?? []).some((one) => one.id === askedSegment))
    demand("账本里没有段 " + askedSegment + "（" + (session?.id ?? "（还没有在推进的一期）") + " 里的是 " +
      ((session?.segments ?? []).map((one) => one.id).join("、") || "（一个都没有）") + "）");

  // 判决这一格问的是「哪一段审查通过了」：按的那一段不在那一列里，就说清它还没过审查——
  // 或者过了、但那段结论已经过期（这一段又动过），那要先重审。
  if (kind === "judgement" && askedSegment && !(gate.waiting ?? []).includes(askedSegment)) {
    const shut = (session?.segments ?? []).find((one) => one.id === askedSegment);
    if (shut && shut.verdict === "pass")
      demand(askedSegment + " 的结论已经过期（这一段又动过）：要重审，先 deed review --segment " + askedSegment);
    demand(askedSegment + " 还没有审查通过：判决在审查通过之后才按得下去");
  }

  // 先看按的是不是那一格。顺序有讲究：说的是另一份时，那句「它还没轮到」比
  // 「此刻那一格关着」更接近事实——按的人问的本来就是「我这一份为什么按不动」。
  if (askedSegment && askedSegment !== gate.segment) {
    const queued = queuedSegments(session ?? { segments: [] }).some((one) => one.id === askedSegment);
    if (queued) demand(askedSegment + " 还没轮到：" + (gate.segment ?? "（此刻没有能按的段）") + " 才是此刻能按的那一格");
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
  // 开始审查那一格长在收活的那一段上：面板不写段号时照闸表补上，人不必知道它叫什么。
  // 别的几格（判决、议题）面板按钮本来就带着段号/议题号——那是这一步「说的是哪一份」，
  // 不能替它猜：空白就是没说清。
  if (kind === "review-start") return write(root, { ...action, segment: gate.segment ?? action.segment });
  return write(root, action);
}
