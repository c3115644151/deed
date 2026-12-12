// cli/submit/echo.mjs：一条事件落完之后该印的那一句话。
// 记账与核对在 verbs/submit.mjs；这里只把「刚发生了什么」说出来，一句话一条。
//
// 一条消息一格：加一种事件就加一行，不加一个分支。原来是一串 if 链（11 条消息=11 个分支），
// 于是每加一条新事件，同一个文件的判断就多一处——而它本来只是「这件事该怎么说」。
import { reproducible } from "../../core/policy/task.mjs";

// 这一批落下的事件，各自那一句话。第二格是落完之后的那份文档（要回查条目落在哪一段）。
const SAY = {
  "goal.set": (ev) => "目的 · " + ev.s + " · " + ev.text,
  // 新条目落到哪一段由账本说得算，不是清单里写着哪一节算哪一段：说出来，别让人
  // 到下一次 deed plan 才发现它换了一节。
  "task.add": (ev, after) => "写进清单 · " + ev.id + " · " + (after.tasks.find((t) => t.id === ev.id)?.segment ?? "") + " · " + ev.title,
  "task.context": (ev) => "补依据 · " + ev.id,
  "task.title": (ev) => "改标题 · " + ev.id + " · " + ev.title,
  "task.criteria": (ev) => "改正标准 · " + ev.id + " · " + ev.why,
  // 交付那一刻就说出它能不能被复核：等下一位审查者来挑，代价是一整轮（中位 16–30 分钟）。
  // 不拒、只印——「能不能核」是这件东西的性质，不是这一条合不合规。
  // 三种交付分得开：带命令/现象的「可复核」、只动了文件的「改了 N 个文件」、什么都没有的「只是说法」。
  // 从前只有两种，于是照 state 走的单人主路（动过文件、没跑命令）被盖成「只是说法」——
  // 与一条什么也没动的交付读起来一样，而它明明有 deed diff 可查。
  "task.done": (ev) =>
    "交付 · " + ev.id + " · " + ev.evidence + labelOf(ev) +
    (ev.checked ?? []).map((one) => "\n      · 核过文件 " + one.path + " 里「" + one.want + "」").join(""),
  // 撤回的是「放弃」还是「交付」，看账本上那条放弃这一刻有没有回了头。
  "task.undo": (ev, after) =>
    (after.tasks.find((t) => t.id === ev.id)?.revived?.some((one) => one.at === ev.at) ? "撤回放弃 · " : "撤回 · ") +
    ev.id + " · " + ev.why,
  "task.defer": (ev) => "延后 · " + ev.id + " · " + ev.why,
  "task.drop": (ev) => "放弃 · " + ev.id + " · " + ev.why,
  "task.carry": (ev, after) => "改到下一段 · " + ev.id + " · " + (after.tasks.find((t) => t.id === ev.id)?.segment ?? ""),
};

const labelOf = (ev) => {
  if (reproducible(ev)) return " · 可复核";
  const moved = (ev.changed ?? []).length;
  const old = (ev.preDirty ?? []).length;
  // 动过的每一个都开工前就脏：这条其实没有自己的改动——直接说这一句，别让人拿「改了 4 个」当凭据。
  const everyOld = moved > 0 && (ev.changed ?? []).every((one) => (ev.preDirty ?? []).includes(one));
  if (everyOld) return " · 触及的 " + moved + " 个文件全是开工前就脏的（这条没有自己的改动）";
  if (moved > 0)
    return " · 改了 " + moved + " 个文件（deed diff " + ev.id + " 看逐行）" +
      (old > 0 ? "，其中 " + old + " 个开工前就脏（不是这条写的）" : "");

  return " · 只是说法";
};

export const echoEach = (evs, after) => {
  for (const ev of evs) {
    const say = SAY[ev.k];
    if (say) console.log(say(ev, after));
  }
};
