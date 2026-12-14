// cli/verbs/roadmap/set.mjs：换掉整体目标句——它是项目的根，改它要写理由。
import { fail, guard, transact } from "../../session.mjs";
import { printRoadmap } from "./view.mjs";

export default function setGoal({ flags, doc }) {
  const goal = String(flags.goal).trim();
  if (!goal) fail("整体计划的目标不能是空的");
  if (doc.roadmap && doc.roadmap.goal?.text && doc.roadmap.goal.text !== goal && !flags.why)
    fail('改整体目标要写 --why "为什么"：它是项目的根，不能只换一句话');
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
