// cli/verbs/settings/show.mjs：只读那一屏——每格一行「键 · 现在的值 · 改它会怎样」，下一行是能照抄的命令。
import { mechanismState } from "../../../core/mechanisms/state.mjs";
import { configOf, shown } from "./config.mjs";

const printSettings = (config, states) => {
  console.log("");
  console.log("设置 · 账本是规则，.deed/config.json 是它的镜像");
  console.log("  team · " + config.team + " · 这个工作区有几个执行者；solo 时 deed delegate 不派活");
  console.log('    deed settings team team|solo --why "为什么"');
  console.log("  sign · " + config.sign + " · 签收谁按；agent 时 deed sign --words \"…\" 过一次签收闸就能记账");
  console.log('    deed settings sign user|agent --why "为什么"');
  console.log("  board.port · " + config.board.port + " · 这个工作区单独预览（deed serve）用的端口；入口的号在 ~/.deed/hub.json");
  console.log('    deed settings board.port 7317 --why "为什么"');
  console.log("  gates.commit · " + shown(config.gates.commit) + " · 提交前要按顺序跑的命令");
  console.log("    deed settings gates.commit '[\"npm test\"]' --why \"为什么\"（none 清空）");
  console.log("  gates.check · " + shown(config.gates.check) + " · 体检时按顺序跑的门");
  console.log("    deed settings gates.check '[\"npm test\"]' --why \"为什么\"（none 清空）");
  console.log("");
  console.log("机制 · " + states.length + " 条 · 启用 " + states.filter((one) => one.on).length);
  for (const one of states)
    console.log("  " + (!one.installed ? "✗" : one.on ? "✓" : "—") + " " + one.id + " · " + one.tier + " · 默认 " + one.default + (one.installed ? "" : " · 未装"));
  console.log('    deed mechanism enable <id> · deed mechanism disable <id>（--why "为什么"）');
  console.log("");
  console.log('改一格：deed settings <键> <值> --why "为什么"；全部开关的细节不在这一屏，按上面那行照抄');
};

export default function show(doc) {
  printSettings(configOf(doc), mechanismState(doc));
  console.log("");
  console.log("下一步看 deed state");
}
