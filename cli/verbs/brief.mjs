import fs from "node:fs";
import { parse, load, targetSession, ROOT } from "../session.mjs";
import { goalOf } from "../../core/mechanisms/executors/session.mjs";
import { notesOf, planOf } from "../../lib/session-dir.mjs";
import { rel } from "../../lib/store.mjs";

// 讨论这一期长什么样：名字、目标句、用过的速记与可选计划文档。
export default function brief(argv) {
  const { flags } = parse(argv, "brief");
  const { doc } = load();
  const session = targetSession(doc, flags);
  const turns = session.turns ?? [];
  const replies = session.replies ?? [];
  const rounds = turns.filter((one) => one.who === "user").length;
  const notes = notesOf(ROOT, session);
  const plan = planOf(ROOT, session);
  console.log("==" + session.id + " · 这一期的讨论 ==");
  console.log("名字 · " + (session.name?.text ?? "（还没名字）deed name \"一句话的档案名\""));
  console.log("目标 · " + (goalOf(session) ?? "（还没写）deed goal \"一句话说清这件事做成什么样\""));
  console.log("轮次 · " + rounds + " 轮 · 原文 " + (turns.length + replies.length) + " 条");
  console.log("速记 · " + (fs.existsSync(notes) ? rel(ROOT, notes) : "未写（" + rel(ROOT, notes) + "）"));
  console.log("计划 · " + (fs.existsSync(plan) ? rel(ROOT, plan) : "未写（可选，不影响执行）"));
}
