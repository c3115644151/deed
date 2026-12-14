// cli/verbs/roadmap/advice.mjs：这张表底下那一句——还能开一期、在等依赖、还是该先加一段。
import { nextPhase } from "../../../core/facts/roadmap.mjs";

export default function advice(roadmap, phases) {
  if (roadmap.active)
    return "  再开一期 · deed open --phase " + roadmap.active + ' --goal "…"（这一期走完再开；这一刻的下一步看 deed state）';
  const next = nextPhase(roadmap);
  const waiting = phases.find((one) => one.status === "planned");
  if (next) return "  再开一期 · deed open --phase " + next.id + ' --goal "…"（下一步看 deed state）';
  if (waiting) return "  计划 · 等待 " + waiting.id + " 的依赖完成";
  return "  计划 · deed phase add P" + (phases.length + 1) + ' --title "…"';
}
