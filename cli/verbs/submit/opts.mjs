// cli/verbs/submit/opts.mjs：--run、--expect-exit、--check 三个开关怎么说——拒绝都在这里说，记账不碰。
import { fail } from "../../session.mjs";

export default function optsOf(flags) {
  const command = flags.run === undefined ? null : String(flags.run);
  // 这条命令要的是退出几：验证失败路径的交付（拒绝、--verify 的失败分支）本来就该非零。
  const expectExit = flags["expect-exit"] === undefined ? 0 : Number(flags["expect-exit"]);
  if (!Number.isInteger(expectExit) || expectExit < 0 || expectExit > 255)
    fail("--expect-exit 要写成 0–255 的整数：" + String(flags["expect-exit"]) + "；它说的是那条命令要退出几");
  if (expectExit !== 0 && command === null)
    fail("--expect-exit 要跟着 --run 一起用：它说的是 --run 那条命令要退出几");
  // --check：只看清单这一面落不落得下去，不记账、不真跑命令。
  // 它替掉的是「改一条、再来一条」：清单有 7 处说不通时，从前要 submit 七次才知道。
  const dry = flags.check === true;
  if (dry && command !== null) fail("--check 只看清单这一面，不真跑：去掉 --run；真记账时它才跑");
  return { command, expectExit, dry };
}
