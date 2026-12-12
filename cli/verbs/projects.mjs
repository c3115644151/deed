import path from "node:path";
import { readHub, registerProject, removeProject, summaries } from "../../lib/projects.mjs";
import { ROOT, parse, guard, fail } from "../session.mjs";

// projects: 管入口名单，不管项目状态。每个项目的事实仍在自己的 .deed。
export default function projects(argv) {
  const { flags, words } = parse(argv, "projects");
  const action = String(words[0] ?? "list");
  guard(() => {
    if (action === "add") {
      const root = path.resolve(words[1] ?? ROOT);
      const one = registerProject(root);
      console.log("已登记 · " + one.name + " · " + one.id + " · " + one.root);
      return;
    }
    if (action === "remove" || action === "rm") {
      const id = String(words[1] ?? "").trim();
      if (!id) fail("要指定移除哪个项目：deed projects remove <id>（deed projects 先看编号）");
      if (!removeProject(id)) fail("登记表里没有这个项目：" + id);
      console.log("已移除 · " + id);
      return;
    }
    if (action !== "list") fail("deed projects 只认 list / add / remove：" + action);
    const rows = summaries();
    if (flags.json) {
      console.log(JSON.stringify(rows, null, 2));
      return;
    }
    const hub = readHub();
    console.log("项目 · " + rows.length + " 个 · hub 端口 " + hub.port);
    for (const row of rows) {
      console.log(
        "  " + row.id + " · " + row.name + " · " + row.status + " · " + row.phase +
          (row.session ? " · " + row.session : "") + " · " + row.root,
      );
      if (row.error) console.log("    " + row.error);
    }
    if (rows.length === 0) console.log("  还没有项目：deed projects add <path>");
  });
}
