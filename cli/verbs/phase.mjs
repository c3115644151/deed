// phase: 整体计划里的一个计划段。它只是容器：有编号、标题与依赖；
// 开始与完成由挂在它下面的期决定，没有单独的 phase start/done。
import { split } from "../session/look.mjs";
import { parse, load, guard, transact, fail } from "../session.mjs";
import { printRoadmap } from "./roadmap.mjs";

const phaseArgs = (words) => {
  const action = words[0];
  const id = words[1];
  if (!action || !id) fail("用法：deed phase add P1 --title \"…\"（deed phase 只读时列出计划段）");
  return { action, id };
};

export default function phase(argv) {
  const { flags, words } = parse(argv, "phase");
  const { doc } = load();
  if (!words.length) {
    printRoadmap(doc);
    return;
  }
  const { action, id } = phaseArgs(words);
  guard(() => {
    if (action === "add") {
      const title = String(flags.title ?? "").trim();
      if (!title) fail('deed phase add ' + id + ' --title "…"（计划段要有标题）');
      const { doc: after } = transact(flags, () => ({
        k: "phase.add",
        s: null,
        id,
        title,
        dependsOn: split(flags["depends-on"]),
        by: "agent",
      }));
      console.log("计划段 · " + id + " · " + title);
      printRoadmap(after);
      return;
    }
    if (action === "change") {
      const why = String(flags.why ?? "").trim();
      if (!why) fail("改计划段要写 --why \"为什么\"");
      const hasTitle = flags.title !== undefined;
      const hasDeps = flags["depends-on"] !== undefined;
      if (hasTitle === hasDeps) fail("一次改一样：--title \"…\" 或 --depends-on P0（可空数组用 --depends-on \"\"）");
      const field = hasTitle ? "title" : "dependsOn";
      const to = hasTitle ? String(flags.title).trim() : split(flags["depends-on"]);
      if (hasTitle && !to) fail("计划段标题不能是空的");
      const { doc: after } = transact(flags, () => ({
        k: "phase.change", s: null, id, field, to, why, by: "agent",
      }));
      console.log("计划段改动 · " + id + " · " + field);
      printRoadmap(after);
      return;
    }
    fail("deed phase 只认 add、change；开始与完成由期决定：" + action);
  });
}
