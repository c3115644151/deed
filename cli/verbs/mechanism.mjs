// mechanism: 看机制清单，或安装、启停、迁移一条。状态只写进账本（mechanism.change），不读磁盘投影。
import { MECHANISMS, mechanismById } from "../../core/mechanisms/registry.mjs";
import { enabledOf, mechanismState } from "../../core/mechanisms/state.mjs";
import { executeMechanism } from "../../core/mechanisms/executor.mjs";
import { graphOf, TIER_ORDER } from "../../core/mechanisms/graph.mjs";
import { portsFor } from "../../lib/ports.mjs";
import { ROOT, parse, transactMany, fail, load } from "../session.mjs";
import { guardAsync } from "../session/report.mjs";

const impactOf = (id, enabled) => {
  const gone = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const one of MECHANISMS) {
      if (!enabled.has(one.id) || gone.has(one.id)) continue;
      if ((one.requires ?? []).some((need) => gone.has(need))) {
        gone.add(one.id);
        grew = true;
      }
    }
  }
  gone.delete(id);
  return [...gone];
};

export default async function mechanism(argv) {
  const { flags, words } = parse(argv, "mechanism");
  const action = String(words[0] ?? "list").trim();
  const id = String(words[1] ?? "").trim();
  return guardAsync(async () => {
    const { doc } = load();
    const enabled = enabledOf(doc);
    if (action === "graph") {
      const graph = graphOf({ enabled });
      if (flags.json) {
        console.log(JSON.stringify(graph, null, 2));
      } else {
        console.log("");
        console.log("机制图谱 · " + graph.nodes.length + " 条 · 启用 " + enabled.size);
        for (const tier of TIER_ORDER) {
          const rows = graph.nodes.filter((one) => one.tier === tier);
          if (rows.length === 0) continue;
          console.log("  " + tier);
          for (const one of rows)
            console.log("    " + (one.on ? "✓" : "—") + " " + one.id + (one.requires.length ? " ← " + one.requires.join("、") : "") + (one.executor ? "" : one.entry ? " · 入口 " + one.entry : " · 未接执行器"));
        }
        for (const one of graph.missing) console.log("  ✗ 依赖不存在：" + one.to + " ← " + one.from);
        for (const one of graph.problems) console.log("  ✗ " + one.detail);
        console.log("  装配 · " + (graph.problems.length === 0 ? "通过" : "未通过") + " · " + graph.order.join(" → "));
      }
      if (graph.missing.length > 0 || graph.problems.length > 0) process.exitCode = 1;
      return;
    }
    if (action === "list" || (!id && action !== "enable" && action !== "disable")) {
      console.log("");
      console.log("机制 · " + MECHANISMS.length + " 条 · 启用 " + enabled.size);
      for (const one of mechanismState(doc)) {
        console.log("  " + (!one.installed ? "✗" : one.on ? "✓" : "—") + " " + one.id + " · " + one.tier + " · 默认 " + one.default + (one.installed ? "" : " · 未装"));
      }
      return;
    }
    if (!["install", "enable", "disable", "uninstall", "migrate", "run"].includes(action))
      fail("机制只认七件事：列清单、install <id>、enable <id>、disable <id>、uninstall <id>、migrate <id>、run <id>");
    if (!id) fail("要指定哪条机制：" + (action === "enable" ? "enable" : "disable") + " <id>");
    const one = mechanismById(id);
    if (!one) fail("没有这条机制：" + id);

    if (action === "run") {
      if (!one.executor) fail("这条机制没有执行器：" + id + "；只有卡上声明 executor 的机制能 run");
      let input = null;
      if (flags.input !== undefined) {
        try {
          input = JSON.parse(String(flags.input));
        } catch (error) {
          fail("--input 不是合法 JSON：" + error.message);
        }
      }
      input = input ?? {};
      if (!input.ports) input.ports = portsFor(ROOT);
      let result;
      try {
        result = await executeMechanism({ card: one, doc, input });
      } catch (error) {
        fail(error.message);
      }
      console.log(JSON.stringify(result, null, 2));
      return;
    }

    if (action === "install") {
      const saved = doc.mechanisms?.[id];
      if (!saved || saved.installed !== false) {
        console.log("机制 " + id + " 已经装上");
        return;
      }
      const why = String(flags.why ?? "").trim() || "deed mechanism install " + id;
      transactMany(flags, () => [{
        k: "mechanism.change", id, action: "install", version: one.version, why, by: "user",
      }]);
      console.log("机制 · install · " + id + " · 已装上，用 enable 启用");
      return;
    }
    if (action === "uninstall") {
      const saved = doc.mechanisms?.[id];
      if (saved?.installed === false) {
        console.log("机制 " + id + " 本来就没装");
        return;
      }
      if (enabled.has(id)) fail("先停用再卸下：" + id);
      const why = String(flags.why ?? "").trim() || "deed mechanism uninstall " + id;
      transactMany(flags, () => [{
        k: "mechanism.change", id, action: "uninstall", version: one.version, why, by: "user",
      }]);
      console.log("机制 · uninstall · " + id + " · 已卸下；旧事件仍可读");
      return;
    }
    if (action === "migrate") {
      if (doc.mechanisms?.[id]?.installed === false) fail("先安装再迁移：" + id);
      const current = doc.mechanisms?.[id]?.version ?? null;
      if (current === one.version) {
        console.log("机制 " + id + " 已经是第 " + one.version + " 版");
        return;
      }
      const why = String(flags.why ?? "").trim() || "deed mechanism migrate " + id;
      transactMany(flags, () => [{
        k: "mechanism.change",
        id,
        action: "migrate",
        version: one.version,
        why,
        by: "user",
      }]);
      console.log("机制 · migrate · " + id + " · 从 " + (current ?? "未记") + " 到 " + one.version);
      return;
    }
    const next = new Set(enabled);
    if (action === "enable") {
      if (doc.mechanisms?.[id]?.installed === false) fail("先安装再启用：" + id);
      const missing = (one.requires ?? []).filter((need) => !enabled.has(need));
      if (missing.length > 0) fail("要启用 " + id + "，先启用：" + missing.join("、"));
      next.add(id);
    } else {
      if (!enabled.has(id)) {
        console.log("机制 " + id + " 本来就没启用");
        return;
      }
      const impact = impactOf(id, enabled);
      if (impact.length > 0 && !flags.force)
        fail("停用 " + id + " 会带走：" + impact.join("、") + "；确认要一并停用就加 --force");
      next.delete(id);
      if (flags.force) for (const need of impact) next.delete(need);
    }

    const why = String(flags.why ?? "").trim() || "deed mechanism " + action + " " + id;
    const touched = action === "disable" && flags.force ? [id, ...impactOf(id, enabled)] : [id];
    transactMany(flags, () => touched.map((oneId) => {
      const card = mechanismById(oneId);
      return {
        k: "mechanism.change",
        id: oneId,
        action,
        version: card?.version ?? 1,
        why: oneId === id ? why : why + " · 一并停用",
        by: "user",
      };
    }));
    console.log("机制 · " + action + " · " + id + " · 现在启用 " + next.size + " 条");
    if (action === "disable" && flags.force) console.log("  一并停用 · " + touched.slice(1).join("、"));
  });
}
