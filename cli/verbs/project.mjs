import { projectState } from "../../core/checks.mjs";
import { nextAction } from "../../core/policy/step.mjs";
import { treeOf } from "../../lib/tree.mjs";
import { ROOT, fail } from "../session.mjs";
import { write } from "../command.mjs";

// "core=core:,app=cli:core+lib" → [{role:"core",dir:"core",mayImport:[]},{role:"app",dir:"cli",mayImport:["core","lib"]}]
// 左边的"格"可以省：省了就等于目录名——但目录名和范式不一样时（cli 是 app），必须写清它认领哪一格。
const layersOf = (text) =>
  String(text)
    .split(",")
    .map((one) => one.trim())
    .filter(Boolean)
    .map((one) => {
      const [rest, klass] = one.split("|");
      const [head, may] = rest.split(":");
      const [role, dir] = head.includes("=") ? head.split("=") : [head, head];
      if (!dir || !dir.trim()) throw new Error("分层要写成 格=目录:可以依赖的格|类（依赖用 + 连）：" + one);
      return {
        role: (role ?? "").trim() || dir.trim(),
        dir: dir.trim(),
        mayImport: (may ?? "").split("+").map((x) => x.trim()).filter(Boolean),
        ...(klass && klass.trim() ? { class: klass.trim() } : {}),
      };
    });

export default write("project", {
  build: (doc0, flags) => {
    // 工作区可以是项目，也可以只是干活的地方。声明是账本事实：可以改，旧的留在历史里。
    const before = doc0.project ?? null;
    const shape = flags.shape ?? before?.shape;
    if (!shape) fail('声明成项目要说清是哪一类：deed project --shape software|document|data|work|free');
    const background = flags.background ?? before?.background ?? "";
    const layers = flags.layers === undefined ? before?.layers ?? [] : layersOf(flags.layers);
    // 子路径的结构类：一层的类可以细分（core 里既有脊柱 core/replay，也有实体 core/policy）。
    const partsOf = (text) =>
      String(text ?? "")
        .split(",")
        .map((one) => one.trim())
        .filter(Boolean)
        .map((one) => {
          const [dir, klass] = one.split("|");
          if (!dir || !klass) throw new Error("子路径要写成 目录|类：" + one);
          return { dir: dir.trim().replace(/\/+$/u, ""), class: klass.trim() };
        });
    const parts = flags.parts === undefined ? before?.parts ?? [] : partsOf(flags.parts);
    const extras =
      flags.extras === undefined
        ? before?.extras ?? []
        : String(flags.extras).split(",").map((one) => one.trim()).filter(Boolean);
    // 项目区：一条路径要么在某个区里，要么在区外。没写就是全区。
    const areas =
      flags.area === undefined
        ? before?.areas ?? []
        : String(flags.area).split(",").map((one) => {
            const [dir, kind] = one.split(":");
            if (!dir || !dir.trim()) throw new Error("项目区要写成 目录 或 目录:类型：" + one);
            const clean = dir.trim().replace(/\/+$/u, "");
            return kind && kind.trim() ? { dir: clean, kind: kind.trim() } : { dir: clean };
          });
    return { k: "project.declare", shape, background, layers, parts, extras, areas, by: "agent" };
  },
  say: (ev, doc) => {
    // 通过率照着这一条声明当场算：压着的目录与空背景都在这两句里说出口。
    const after = projectState(
      { ...doc, project: { shape: ev.shape, background: ev.background, layers: ev.layers, parts: ev.parts, extras: ev.extras, areas: ev.areas } },
      treeOf(ROOT),
    );
    console.log("项目 · " + ev.shape + " · " + after.passed + "/" + after.total + " 条通过");
    if (ev.background.trim() === "") console.log('  背景还空着：deed project --background "这个项目是什么、为谁、不做什么"');
    if (ev.layers.length === 0) console.log('  分层还空着：deed project --layers "core=core:,app=cli:core+lib"');
    if (after.missing.length > 0) console.log("  未通过：" + after.missing.join("、"));
    const step = nextAction(doc, doc.config);
    console.log("  下一步 · " + step.who + " · " + step.what + "：" + step.text);
  },
});
