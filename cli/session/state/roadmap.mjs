// cli/session/state/roadmap.mjs：整体计划那三行——目标、进行中的段、之后排着的段。
import { activePhase, nextPhase, phaseLabel, phasesOf } from "../../../core/facts/roadmap.mjs";

export function roadmap(doc) {
  if (!doc.roadmap) return;
  const active = activePhase(doc.roadmap);
  const planned = phasesOf(doc.roadmap).filter((one) => one.status === "planned");
  const next = nextPhase(doc.roadmap);
  console.log("整体计划 · " + (doc.roadmap.goal?.text ?? "（目标未写）"));
  console.log(
    "  计划段 · " +
      (active
        ? phaseLabel(active) + " · 进行中"
        : next
          ? "没有进行中的；deed open --phase " + next.id
          : planned[0]
            ? "没有进行中的；" + planned[0].id + " 的依赖还没完成"
            : "没有进行中的；deed phase add P" + (phasesOf(doc.roadmap).length + 1) + ' --title "…"'),
  );
  if (planned.length > 0) console.log("  之后 · " + planned.map(phaseLabel).join("；"));
}