// cli/verbs/deliver/ran.mjs：--run 与 --expect-exit——先认这两个开关，再真跑一次（或被复用），再过那道闸。
import { ROOT, fail } from "../../session.mjs";
import { runGate } from "../../submit/gate.mjs";
import { observeRun } from "../../submit/observed.mjs";

export default function ran({ flags, past }) {
  const command = flags.run === undefined ? null : String(flags.run);
  const expectExit = flags["expect-exit"] === undefined ? 0 : Number(flags["expect-exit"]);
  if (!Number.isInteger(expectExit) || expectExit < 0 || expectExit > 255)
    fail("--expect-exit 要写成 0–255 的整数：" + String(flags["expect-exit"]) + "；它说的是那条命令要退出几");
  if (expectExit !== 0 && command === null)
    fail("--expect-exit 要跟着 --run 一起用：它说的是 --run 那条命令要退出几");
  const { earlierRun, observed } = observeRun({ root: ROOT, past, command, expectExit });
  runGate(observed, expectExit);
  return { observed, earlierRun };
}
