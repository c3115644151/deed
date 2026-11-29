// board/gate/judgement：面板上判决那一下——审查通过之后由人按的那一格。
//
// 条件不成立就 demand：面板上那句话就是原因，账本一个字不多。
import { record } from "../../lib/record.mjs";
import { demand, sessionOf } from "./shared.mjs";

export const judgementGate = (root, action) => {
  const id = String(action.segment ?? "").trim();
  if (!id) demand("判决要说是哪一段");
  return record(
    root,
    (doc) => {
      const session = sessionOf(doc, action.session ?? null);
      if (!session) demand("还没有在推进的一期");
      if (session.closeKind) demand("这一期已经结束");
      const home = session.segments.find((one) => one.id === id);
      if (!home) demand("账本里没有段 " + id);
      if (home.closedAt !== null) demand(home.id + " 已经判过了");
      if (home.verdict !== "pass") demand(home.id + " 还没有审查通过：判决在审查通过之后才按得下去");
      return { k: "verdict.pass", s: session.id, segment: id, by: "user", via: "panel" };
    },
    { at: action.at ?? null },
  );
};
