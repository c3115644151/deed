// cli/verbs/delegate/prompt.mjs：任务包那一段文字——它是 worker 拿到的全部上下文，写给一个没有本会话记忆的人。
import { goalOf, nameOf } from "../../../core/mechanisms/executors/session.mjs";
import { ROOT } from "../../session.mjs";

export const promptOf = (session, segment, rows, worker) => [
  "你是 deed 的 worker。工作区 · " + ROOT,
  "档案 · " + session.id + (nameOf(session) === session.id ? "" : " · " + nameOf(session)) + (goalOf(session) ? " · 目标 · " + goalOf(session) : " · 目标还没写"),
  "段 · " + segment + " · 这是当前接收交付的那一段",
  "worker · " + worker + "（这一份档案只有一份；不要 deed open，不要另开会话）",
  "先运行 · deed state --session " + session.id + " --json",
  "",
  "只领这 " + rows.length + " 条：" + rows.map((one) => one.id).join("、"),
  "每一条都先领、再做、再交；不要动 tasks.md，不要 deed submit，不要替别的 worker 交付。",
  ...rows.flatMap((one) => [
    "",
    "## " + one.id + " · " + one.title,
    "段 · " + one.segment + " · 标准 · " + one.criteria,
    "领 · deed claim " + one.id + " --session " + session.id + " --worker " + worker + " --paths \"写你实际会碰的路径，逗号分隔\"",
    "做 · 只改你领的路径；碰了范围外的文件，交付会被拒",
    "交 · deed deliver " + one.id + " --session " + session.id + " --worker " + worker + " --claim \"跑了什么、结果几比几\"",
  ]),
  "",
  "卡住就停下，把原因留在交付记录里；不要替人签收，也不要改别人的条目。",
].join("\n");
