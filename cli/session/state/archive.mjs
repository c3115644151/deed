// cli/session/state/archive.mjs：已经在别处的期——归档那几行，以及最后一份期关掉之后那一句闸门。
import { phaseById, phaseLabel, phasesOf } from "../../../core/facts/roadmap.mjs";
import { stamp0 } from "../../../lib/format.mjs";

export function archived(doc) {
  for (const one of doc.sessions)
    if (one.closedAt)
      console.log(
        "  归档 · " + one.id + " · " + (one.name?.text ?? one.title ?? "未命名") + " · " + (one.closeKind === "signed" ? (one.sign?.forced ? "强制签收" : "签收") : "搁下") + " · " + stamp0(one.closedAt) + "（deed session " + one.id + " 可继续）",
          );
}

// F23：最后一份期签收之后，这一段下面的期就都关了——「没有开着的期」不等于闸门过了。
// 这里问一句，不替人下结论：闸门写在方案里，账本里没有它的位置。
export function gate(doc) {
  const justClosed = doc.sessions.filter((one) => one.closedAt).at(-1);
  if (justClosed?.phase) {
    const ph = phaseById(doc.roadmap, justClosed.phase);
    if (ph && ph.status === "done")
      console.log(
        "  计划段 " + phaseLabel(ph) + " · 这一段的期都关了：退出闸门（写在方案里的那几条）满足了吗？" +
          "满足就 deed phase add P" + (phasesOf(doc.roadmap).length + 1) + " 往下走；还想在这一段继续做，deed open --phase " + ph.id,
      );
  }
}