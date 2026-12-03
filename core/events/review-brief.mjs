// events/review-brief: 清单交出去——谁看、看哪一段、看的是哪一份；以及撤回来。
import { need, MEANING, meaningOf } from "./shape.mjs";

// review.withdraw 只读：撤回结论的入口撤了，旧账本照读。
export const KINDS = ["review.brief","review.withdraw"];

export const VALIDATE = {
  "review.brief": (ev, meaning) => {
      // 审查只在段里做：清单必须说清是哪一段的。整期清单是第 17 版之前的写法，
      // 旧账本里读得出来，新行不再产生。
      // 第十 8 版起清单只落在段上；第 20 版把期审装回来，整期重新有清单——但那不是
      // 一次「汇总」，是另一个问题（这一期做成的样子、各段之间说不说得通）。
      if (ev.scope === "session" && meaningOf(ev) >= MEANING.noWholeReview && meaningOf(ev) < MEANING.periodReview)
        throw new Error("审查清单落在段上：那一版里整期上不出清单（签收只看各段的结论与条件）");
      // 第 52 版起期审整层撤掉：整期清单只读历史，不再产生新的。
      if (ev.scope === "session" && meaningOf(ev) >= MEANING.skipVerdict)
        throw new Error("审查清单只落在段上：期审（--all）已经撤掉，旧行照读");
      if (ev.scope === "session") need(ev, "goal");
      else need(ev, "segment");
      // 第 20 版起清单写明谁在看（那时是自述的名字）；现在出清单一律在面板上按，
      // 所以这一项写的是 user（名字由通道决定，命令行不收 --by）。
      if (meaningOf(ev) >= MEANING.periodReview) need(ev, "by");
      // 通道记号：面板按的写 "panel"。它不改变能不能，只让账本读得出「这一行是人按的」。
      // 取值收窄，免得将来有人塞一个自述的名字进来。
      // 旧行里还有 "auto"（那时 agent 能自己出清单）：老行从不复检，这里只收新行。
      const vias =
        meaningOf(ev) >= MEANING.sheetSelfServe ? ["panel", "cmd"]
        : meaningOf(ev) >= MEANING.viaPanelOnly ? ["panel"]
        : ["panel", "auto"];
      if (ev.via !== undefined && !vias.includes(ev.via))
        throw new Error("review.brief 的 via 只认 " + vias.join(" 或 ") + "：" + String(ev.via));
      need(ev, "brief");
      // 角色包和清单成对交出去：两份一起给审查者，结论回答的是这两份。
      if (ev.guide !== undefined) need(ev, "guide");
      // 第 52 版起结论从文件里交回来：清单那一条记下那份结论文件的路径。
      if (meaningOf(ev) >= MEANING.skipVerdict) need(ev, "answer");
      return;
  },
  "review.withdraw": (ev, meaning) => {
      need(ev, "segment");
      need(ev, "brief");
      need(ev, "why");
      need(ev, "by");
      return;
  },
};
