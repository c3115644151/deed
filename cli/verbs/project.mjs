import { projectState } from "../../core/mechanisms/executors/checks.mjs";
import { nextAction } from "../../core/policy/step.mjs";
import { treeOf } from "../../lib/tree.mjs";
import { existsSync } from "node:fs";
import path from "node:path";
import { ROOT, fail } from "../session.mjs";
import { write } from "../command.mjs";
import { areasOf, layersOf, partsOf } from "../project/shape.mjs";

export default write("project", {
  build: (doc0, flags) => {
    // 工作区可以是项目，也可以只是干活的地方。声明是账本事实：可以改，旧的留在历史里。
    const before = doc0.project ?? null;
    const shape = flags.shape ?? before?.shape;
    if (!shape) fail('声明成项目要说清是哪一类：deed project --shape software|document|data|work|free');
    const background = flags.background ?? before?.background ?? "";
    const layers = flags.layers === undefined ? before?.layers ?? [] : layersOf(flags.layers);
    const parts = flags.parts === undefined ? before?.parts ?? [] : partsOf(flags.parts);
    const extras =
      flags.extras === undefined
        ? before?.extras ?? []
        : String(flags.extras).split(",").map((one) => one.trim()).filter(Boolean);
    const areas = flags.area === undefined ? before?.areas ?? [] : areasOf(flags.area);
    // 区是「diff 算哪些路径」：写一个盘上没有的目录名，等于把一条边界声明成空话。
    // 一次只写一条时最容易漏掉别的区（这一条是整批替换），所以两次都先说清。
    for (const one of areas) {
      if (!existsSync(path.join(ROOT, one.dir)))
        fail('这个目录在盘上不存在：' + one.dir + '（区要写成 目录:类型，一次写全——它整批替换现有的区）');
    }
    return { k: "project.declare", shape, background, layers, parts, extras, areas, by: "agent" };
  },
  say: (ev, doc) => {
    // 通过率照着这一条声明当场算：阻塞的目录与空背景都在这两句里说出口。
    const after = projectState(
      { ...doc, project: { shape: ev.shape, background: ev.background, layers: ev.layers, parts: ev.parts, extras: ev.extras, areas: ev.areas } },
      treeOf(ROOT),
      { ok: true },
      { scope: "project" },
    );
    console.log("项目 · " + ev.shape + " · " + (after.missing.length ? after.missing.length + " 项待处置" : "健康"));
    if (ev.background.trim() === "") console.log('  背景还空着：deed project --background "这个项目是什么、为谁、不做什么"');
    if (ev.layers.length === 0) console.log('  分层还空着：deed project --layers "core=core:,app=cli:core+lib"');
    if (after.missing.length > 0) console.log("  未通过：" + after.missing.join("、"));
    const step = nextAction(doc, doc.config);
    console.log("  下一步 · " + step.who + " · " + step.what + "：" + step.text);
  },
});
