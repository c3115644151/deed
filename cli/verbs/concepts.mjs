import fs from "node:fs";
import path from "node:path";
import { read } from "../command.mjs";
import { OWNERS } from "../../core/replay/owners.mjs";
import { ROOT } from "../session.mjs";
import { treeOf } from "../../lib/tree.mjs";

// 一个概念的改动半径：谁声明了写它、谁 import 它、谁在别的模块里碰它的字段。
// 这张索引不算事实、不改结构——它回答「改这个概念要去看哪几处」，
// 而这正是「半径」这条标准的数值：越小越省力。
const rowsOf = (tree) => {
  const writers = [...new Set(Object.values(OWNERS).flat())].sort();
  return writers.map((writer) => {
    const file = "core/" + writer;
    const fields = Object.entries(OWNERS).filter(([, list]) => list.includes(writer)).map(([field]) => field);
    // 同名不同实体（closedAt 归段也归会话）的字段不算耦合：数错了会把半径夸大。
    const ownFields = fields.filter((field) => OWNERS[field].length === 1);
    const name = path.basename(writer, ".mjs").replace(/-state$/u, "");
    const importers = (tree.imports ?? []).filter((one) => one.to === file).map((one) => one.from);
    const fieldHitters = Object.entries(tree.writes ?? {})
      .filter(([other]) => other !== file && ownFields.some((field) => (tree.writes[other] ?? []).includes(field)))
      .map(([other]) => other);
    const readers = [...new Set([...importers, ...fieldHitters])].sort();
    return { name, writer: file, fields, importers: [...new Set(importers)].sort(), fieldHitters: [...new Set(fieldHitters)].sort(), readers };
  });
};

const render = (rows) => {
  const lines = [
    "# CONCEPTS · 一个概念改起来要碰几处",
    "",
    "> 由 `deed concepts --write` 生成，别手改。半径 = 写者 + 读它的文件数：数越小，改这个概念越省力。",
    "> 读，是两种真实耦合：import 那个模块；或者在别的模块里碰同一个字段。评论里提到不算。",
    "",
    "| 概念 | 写者 | 半径 | 读它的地方 |",
    "|---|---|---|---|",
  ];
  for (const one of rows) {
    lines.push("| " + one.name + " | `" + one.writer + "` | " + one.readers.length + " | " + (one.readers.length ? one.readers.map((f) => "`" + f + "`").join("、") : "（没有别处）") + " |");
  }
  lines.push("", "字段：" + rows.map((one) => one.name + "（" + one.fields.join("、") + "）").join(" · "), "");
  return lines.join("\n");
};

export default read("concepts", ({ flags }) => {
  const rows = rowsOf(treeOf(ROOT));
  const text = render(rows);
  if (flags.write) {
    fs.writeFileSync(path.join(ROOT, "docs", "CONCEPTS.md"), text, "utf8");
    console.log("概念索引 · " + rows.length + " 个 · docs/CONCEPTS.md");
    return;
  }
  for (const one of rows) console.log(one.name.padEnd(10) + "半径 " + String(one.readers.length).padStart(3) + " · " + one.writer);
});
