import { parse, load, targetSession } from "../session.mjs";
import { goalOf } from "../../core/mechanisms/executors/session.mjs";

// 讨论这一期长什么样：名字、目标句，和说过几轮、留了几条原文。
//
// 它不是结论的摘要，而是一期档案的抬头：四格退场之后，讨论的产物是速记与
// 可选计划文档（docs/DESIGN.md）——这两样现在还没有，所以这里只报「有什么」，
// 原文留在账本里按轮取，谁要读原话就按号去拿。
export default function brief(argv) {
  const { flags } = parse(argv, "brief");
  const { doc } = load();
  const session = targetSession(doc, flags);
  const turns = session.turns ?? [];
  const replies = session.replies ?? [];
  const rounds = turns.filter((one) => one.who === "user").length;
  console.log("==" + session.id + " · 这一期的讨论 ==");
  console.log("名字 · " + (session.name?.text ?? "（还没名字）deed name \"一句话的档案名\""));
  console.log("目标 · " + (goalOf(session) ?? "（还没写）deed goal \"一句话说清这件事做成什么样\""));
  console.log("轮次 · " + rounds + " 轮 · 原文 " + (turns.length + replies.length) + " 条");
  console.log("讨论的产物是速记与计划文档；当前没有，原文都在账本里");
}
