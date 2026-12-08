// cli/review/submit/find.mjs：--submit 先找对象——哪一段、哪一份清单，多段时把候选列出来拒绝。
//
// 纯的：不读盘、不写盘、不印话。清单那几份文件在不在，问 verb 传进来的端口 probe。

import { refuse } from "../refusal.mjs";

// 每一段只认最后那一份：再出一份清单，前一份没人回答也不再是「这一段在等结论」。
// 最后那份撤回了或答过了，这一段就没有在等的清单——不回头找更早那份。
const latestBySegment = (session) => {
  const last = new Map();
  for (const one of session.briefs ?? []) {
    if (one.scope === "segment") last.set(one.segment, one);
  }
  for (const [id, one] of last) {
    if (one.answeredBy !== null || one.withdrawnAt !== undefined) last.delete(id);
  }
  return last;
};

export const findSheet = ({ flags, session }) => {
  const waitingBySegment = latestBySegment(session);
  const segments = [...waitingBySegment.keys()];
  // 同时有几段在等结论时不替人挑：猜错了，一段的结论会落到另一段的清单上。
  if (!flags.segment && segments.length > 1) {
    const lines = segments.map((id) => {
      const one = waitingBySegment.get(id);
      return "  " + id + " · " + one.brief + " · " + (one.answer ?? "（旧清单没有结论文件）");
    });
    refuse("同时有几段在等结论：写 --segment 指定是哪一段\n" + lines.join("\n"));
  }
  if (!flags.segment && segments.length === 0) refuse("现在没有等结论的清单：先 deed review --segment S0x.N 出一份");
  const id = flags.segment ?? segments[0];
  const seg = session.segments.find((one) => one.id === id);
  if (!seg) refuse("会话 " + session.id + " 里没有段 " + id);
  const handed = waitingBySegment.get(id) ?? null;
  if (!handed) refuse("段 " + id + " 没有等结论的清单：先 deed review --segment " + id + " 出一份");
  // 旧清单（第 52 版以前）没有结论文件：它的结论是开关写下的，不能拿文件补。
  if (!handed.answer)
    refuse("段 " + id + " 已发出的那份清单是旧写法（没有结论文件）：先 deed review --segment " + id + " 另出一份");
  return { seg, handed };
};

// 清单、角色包、结论文件三份都在，才读得下去；少哪份说哪份。
export const requireFiles = ({ seg, handed, probe }) => {
  if (!probe.exists(handed.brief)) refuse("清单不在了（" + handed.brief + "）：先 deed review --segment " + seg.id + " 另出一份");
  if (handed.guide && !probe.exists(handed.guide))
    refuse("角色包不在了（" + handed.guide + "）：先 deed review --segment " + seg.id + " 另出一份");
  if (!probe.exists(handed.answer))
    refuse("结论文件不在了（" + handed.answer + "）：先 deed review --segment " + seg.id + " 另出一份");
};
