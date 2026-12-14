// mechanism: 看机制清单，或安装、启停、迁移一条。状态只写进账本（mechanism.change），不读磁盘投影。
//
// 一个动作一个模块（cli/verbs/mechanism/*.mjs）：这个文件只做分派。七支挤在一处时（37 个分支），
// 读的人要在一屏里跨七个动作找自己那一支；拆开之后每一支只答一个问题，加一支也不用改别人。
import { enabledOf } from "../../core/mechanisms/state.mjs";
import { parse, fail, load } from "../session.mjs";
import { guardAsync } from "../session/report.mjs";
import graph from "./mechanism/graph.mjs";
import list from "./mechanism/list.mjs";
import install from "./mechanism/install.mjs";
import uninstall from "./mechanism/uninstall.mjs";
import migrate from "./mechanism/migrate.mjs";
import run from "./mechanism/run.mjs";
import toggle from "./mechanism/toggle.mjs";

const ROWS = {
  graph,
  list,
  install,
  uninstall,
  migrate,
  run,
  enable: (ctx) => toggle(ctx, "enable"),
  disable: (ctx) => toggle(ctx, "disable"),
};

const USABLE = "列清单、install <id>、enable <id>、disable <id>、uninstall <id>、migrate <id>、run <id>";

export default async function mechanism(argv) {
  const { flags, words } = parse(argv, "mechanism");
  const action = String(words[0] ?? "list").trim();
  const id = String(words[1] ?? "").trim();
  return guardAsync(async () => {
    const { doc } = load();
    const ctx = { flags, doc, enabled: enabledOf(doc), id };
    if (action === "graph") return graph(ctx);
    // 没给号又没说是启停时，就是「列清单」：deed mechanism 与 deed mechanism install 同一屏。
    const listed = action === "list" || (!id && action !== "enable" && action !== "disable");
    const row = listed ? list : ROWS[action] ?? null;
    if (!row) fail("机制只认七件事：" + USABLE);
    if (!id && !listed) fail("要指定哪条机制：" + (action === "enable" ? "enable" : "disable") + " <id>");
    return row(ctx);
  });
}
