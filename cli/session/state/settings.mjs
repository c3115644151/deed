// cli/session/state/settings.mjs：设置那几行——每一条改动，以及文件与账本不一致时的提示。
import { configDrift } from "../../../core/policy/review/drift.mjs";
import { readConfigFile } from "../../../lib/store.mjs";
import { stamp0 } from "../../../lib/format.mjs";
import { ROOT } from "../base.mjs";

export function settings(doc, { full }) {
  // init 写的那两条是基线，不是"有人改过设置"：每看一次状态都念一遍，读的人会去找谁动了手。
  // 老账本里这两条的字面量不一样（"init 收下的审查设置"），一律按前缀认：基线不是"有人改过"。
  for (const change of doc.changes) {
    const baseline = /^init 收下/u.test(String(change.why ?? ""));
    if (baseline && !full) continue;
    console.log(
      "  设置" + (baseline ? " 基线" : "改过") + " · " + change.key + " · " + stamp0(change.at) + " · " + change.by + " · " + change.why,
    );
  }
  const drift = configDrift(doc.config, readConfigFile(ROOT));
  if (drift.length > 0)
    console.log(
      "  设置 · 文件与账本不一致 · " + drift.map((one) => one.key).join("、") + "（规则只认账本；改设置用 deed init --force … --why）",
    );
}