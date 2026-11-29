// board/gate/period-review：面板上「整期审」那一下——出一份期审清单。
//
// 「到没到该期审的时候」「手上有没有一份还没回答的期审清单」都在 core/policy/gates 里；
// 闸表关着时 applyGate 把它的原话交回去（已经在判的那一份会以 reuse 交回来）。
// 这里只写这一行。
import { gatesOf } from "../../core/policy/gates.mjs";
import { foldEvents, planWhole, recheck, rel, sessionOf, startSheet } from "./shared.mjs";

export const periodReview = (root, action) => {
  const doc = foldEvents(root);
  const session = sessionOf(doc, action.session ?? null);
  const at = action.at ?? new Date().toISOString();
  const made = planWhole(root, session, at);
  const written = startSheet(
    root,
    (doc) => {
      recheck(doc, (one) => gatesOf(one, one.config).periodReview, made);
      return {
      k: "review.brief",
      s: session.id,
      scope: "session",
      goal: session.goal?.text ?? "这一期没有写下目的",
      brief: rel(root, made.file),
      guide: rel(root, made.guideFile),
      by: "user",
      via: "panel",
      };
    },
    made,
  );
  const nth = session.briefs.filter((one) => (one.scope ?? "segment") === "session").length + 1;
  const said = [
    "期审清单 · " + rel(root, made.file) + "（审什么）· " + session.id + " 的第 " + nth + " 份",
    "  角色包 · " + rel(root, made.guideFile) + "（怎么审）· 两份一起交给审查者",
  ].join("\n");
  return { ...written, ok: true, said };
};
