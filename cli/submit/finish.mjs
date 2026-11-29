// cli/submit/finish.mjs
// 一整批收尾时的三处对账：没有落处的 理由：、一次只交一条、还没关闭的段里条目不能自己消失。
// 这份文件只回答这一个问题。
import { refuse } from "./refusal.mjs";

export const closeBatch = (ctx) => {
  const { plan, one, specs, known } = ctx;
  // 写了 理由： 却没有任何事件可落的行：按条回一句。静默收下等于把人说的话吞掉，
  // 只回一句"没有要落的改动"又让人不知道该去哪找那一条。
  for (const item of plan.items) {
    if (!item.why) continue;
    if (specs.some((spec) => spec.id === item.id)) continue;
    // 放弃/延后过的条目，清单上那行 理由：/延后： 是账本印出来的事实，不是新说的话。
    const was = known.get(item.id);
    if (was && (was.status === "dropped" || was.status === "deferred")) continue;
    refuse(
      item.id + " 没有改到下一段，也没有交付或放弃可撤回：这行 理由： 没有可撤的东西" +
        (item.box === "x" ? "（勾着的条目：交付要写 交付：，撤回要把它改回 - [ ]）" : ""),
    );
  }
  // 一次只做一件事：一次 submit 只收一条交付。同一批里落下好几条，改动的归属
  // 就分不出来（工作区只量了一次差），账本上只能写「这几条共用一份差」——
  // 那是替读账本的人猜。做完一条就勾一条，是这里的规矩，也是它的用法。
  const dones = specs.filter((spec) => spec.k === "task.done");
  if (dones.length > 1)
    refuse(
      "这一批勾了 " + dones.length + " 条交付（" + dones.map((one) => one.id).join("、") + "）：一次只交一条——" +
        "先交此刻在做的那一条（deed state 说是 " + dones[0].id + "），写完 交付： 提交一次，再做下一条。" +
        "账本一个字都没动",
    );
  // 已关闭的段不在这份文件里（它们的事实全在账本上）：缺不等于"消失"。
  // 还没关闭的那几段里，**还没动手**的条目不许自己不见——那才可能是有人把没做的删了、
  // 当作没发生。交过的、判过的、延后的、放弃的都可以折起来不印：它们的事实（含理由）
  // 全在账本上，不印只是不重复，不是丢了。
  const open = new Set(one.segments.filter((seg) => seg.closedAt === null).map((seg) => seg.id));
  const gone = one.tasks.filter((t) => !ctx.mentioned.has(t.id) && t.status === "todo" && open.has(t.segment));
  if (gone.length > 0)
    refuse(
      "清单里少了 " + gone.map((t) => t.id).join("、") + "：还没关闭的段里，账本有的条目不能自己消失——不做了就写成 - [~] " +
        gone[0].id + " " + gone[0].title + "，再加一行 理由：",
    );
  return specs;
};
