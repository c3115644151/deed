import fs from "node:fs";
import path from "node:path";
import { mapOf, renderMap } from "../../lib/map.mjs";
import { ROOT, guard, parse } from "../session.mjs";

// 地图：这份代码由哪些文件组成、每个文件回答什么。它由文件自己的首句注释生成，不靠手抄。
// 写进 .deed/map.md（deed 只写自己的目录）；体检里的「每个文件都在这份地图上」读的就是它。
export default function map(argv) {
  const { flags } = parse(argv, "map");
  guard(() => {
    const entries = mapOf(ROOT);
    const bare = entries.filter((one) => one.claim === null).length;
    if (!flags.write) {
      console.log(renderMap(entries));
      if (bare > 0) console.log('\n' + bare + ' 个文件没有首句：补一句它回答什么，地图上那一行才有意义。');
      return;
    }
    const file = path.join(ROOT, ".deed", "map.md");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, renderMap(entries), "utf8");
    console.log("地图 · .deed/map.md · " + entries.length + " 个文件" + (bare > 0 ? "（" + bare + " 个没有首句）" : ""));
    if (bare > 0) console.log("  没有首句的那几个：" + entries.filter((one) => one.claim === null).slice(0, 6).map((one) => one.file).join("、"));
  });
}
