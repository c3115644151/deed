// roadmap: 整体计划——项目目标与计划段。期只在这条计划里工作；计划段是容器。
import { parse, load, guard, transact, fail } from "../session.mjs";
import { activePhase, nextPhase, phaseLabel, phasesOf } from "../../core/facts/roadmap.mjs";

const line = (phase, now) => {
  // 「已完成」是算出来的（这一段下面的期都关了），不等于闸门过了：label 只说不下结论的那件事。
  // 从前它印「已完成」，工具就等于替项目宣布了「验证期结束」——而退出闸门写在方案里，不在账本里。
  const status = phase.status === "active" ? "进行中" : phase.status === "done" ? "没有开着的期（不是闸门结论）" : "计划中";
  const mark = phase.id === now ? " ← 当前" : "";
  return "  计划段 · " + phaseLabel(phase) + " · " + status + mark;
};

export function printRoadmap(doc) {
  const roadmap = doc.roadmap;
  if (!roadmap) {
    console.log("整体计划 · 未声明");
    console.log('  deed roadmap --goal "这个项目要做成什么"');
    return;
  }
  console.log("整体计划 · " + (roadmap.goal?.text ?? "（目标未写）"));
  const phases = phasesOf(roadmap);
  if (phases.length === 0) {
    console.log("  计划段 · 还没有：deed phase add P1 --title \"…\"");
    return;
  }
  for (const phase of phases) console.log(line(phase, roadmap.active));
  // 「下一步」只有一处（deed state）：这条计划视图只说计划层面还能做什么，不跟 state 抢那一句。
  if (roadmap.active)
    console.log("  再开一期 · deed open --phase " + roadmap.active + ' --goal "…"（这一期走完再开；这一刻的下一步看 deed state）');
  else {
    const next = nextPhase(roadmap);
    const waiting = phases.find((one) => one.status === "planned");
    console.log(
      next
        ? "  再开一期 · deed open --phase " + next.id + ' --goal "…"（下一步看 deed state）'
        : waiting
          ? "  计划 · 等待 " + waiting.id + " 的依赖完成"
          : "  计划 · deed phase add P" + (phases.length + 1) + ' --title "…"',
    );
  }
}

export function roadmapJson(doc) {
  const roadmap = doc.roadmap;
  if (!roadmap) return null;
  return {
    goal: roadmap.goal?.text ?? null,
    active: roadmap.active,
    phases: phasesOf(roadmap).map((one) => ({
      id: one.id,
      title: one.title,
      dependsOn: one.dependsOn,
      status: one.status,
    })),
  };
}

export default function roadmap(argv) {
  const { flags } = parse(argv, "roadmap");
  const { doc } = load();
  if (flags.goal === undefined) {
    if (flags.json) console.log(JSON.stringify(roadmapJson(doc), null, 2));
    else printRoadmap(doc);
    return;
  }
  const goal = String(flags.goal).trim();
  if (!goal) fail("整体计划的目标不能是空的");
  if (doc.roadmap && doc.roadmap.goal?.text && doc.roadmap.goal.text !== goal && !flags.why)
    fail("改整体目标要写 --why \"为什么\"：它是项目的根，不能只换一句话");
  guard(() => {
    const { doc: after } = transact(flags, () => ({
      k: "roadmap.set",
      s: null,
      goal,
      by: "agent",
      ...(flags.why ? { why: String(flags.why) } : {}),
    }));
    printRoadmap(after);
  });
}
