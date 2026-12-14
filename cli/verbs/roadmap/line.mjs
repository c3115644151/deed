// cli/verbs/roadmap/line.mjs：计划段那一行——「已完成」是算出来的（这一段下面的期都关了），
// 不等于闸门过了：label 只说不下结论的那件事。
import { phaseLabel } from "../../../core/facts/roadmap.mjs";

export default function line(phase, now) {
  // 从前它印「已完成」，工具就等于替项目宣布了「验证期结束」——而退出闸门写在方案里，不在账本里。
  const status = phase.status === "active" ? "进行中" : phase.status === "done" ? "没有开着的期（不是闸门结论）" : "计划中";
  const mark = phase.id === now ? " ← 当前" : "";
  return "  计划段 · " + phaseLabel(phase) + " · " + status + mark;
}
