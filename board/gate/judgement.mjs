// board/gate/judgement：面板上判决那一下——审查通过之后由人按的那一格。
//
// 「等你判决的是哪一段、它审查通过了没有」在 core/policy/gates；闸表关着时 applyGate
// 把它的原话交回去。这里只写这一行。
import { record } from "../../lib/record.mjs";
import { demand, sessionOf } from "./shared.mjs";

export const judgementGate = (root, action) => {
  const id = String(action.segment ?? "").trim();
  if (!id) demand("判决要说是哪一段：面板上那一下带着段号，空白的写不下去");
  return record(
    root,
    (doc) => {
      const session = sessionOf(doc, action.session ?? null);
      return { k: "verdict.pass", s: session.id, segment: id, by: "user", via: "panel" };
    },
    { at: action.at ?? null },
  );
};
