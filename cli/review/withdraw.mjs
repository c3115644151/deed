// cli/review/withdraw.mjs
// 撤回一份还没被回答的清单：这一段的冻结到此为止，改完再出下一份。它不是"清单过期"
// 那种自动判断——是一个人在账本上写下"这一份不作数"，谁写的、为什么都留着。
//
// 纯的：不读盘、不写盘、不印话。

import { lastBrief } from "../../core/policy/review/brief.mjs";
import { decided, refuse } from "./refusal.mjs";

export const withdrawPlan = ({ flags, session, seg }) =>
  decided(() => {
    if (flags.verdict) refuse("--withdraw 与 --verdict 是两件事：撤回这份清单，或者回答它，一次只做一件");
    if (!flags.why) refuse('撤回要说清为什么：--why "…"（这条会留在账本上，读的人靠它知道当时怎么回事）');
    const handed = lastBrief(session, seg.id);
    if (!handed) refuse("段 " + seg.id + " 还没有发过清单：没有可撤回的那一份");
    if (handed.withdrawnAt !== undefined) refuse("这份清单已经撤回过了：" + handed.brief);
    if (session.reviews.some((rv) => rv.brief === handed.brief))
      refuse("这份清单已经被回答过（" + handed.brief + "）：结论落过了，撤回它就是把历史改掉");
    return {
      mode: "withdraw",
      session: session.id,
      segment: seg.id,
      brief: handed.brief,
      briefDigest: handed.briefDigest,
      why: flags.why,
    };
  });
