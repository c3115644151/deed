// cli/verbs/mechanism/run.mjs：跑一次带执行器的那类机制。输入是 --input 的 JSON，端口由这一台机器给。
import { executeMechanism } from "../../../core/mechanisms/executor.mjs";
import { portsFor } from "../../../lib/ports.mjs";
import { ROOT, fail } from "../../session.mjs";
import { cardOf } from "./shared.mjs";

export default async function run({ flags, doc, id }) {
  const one = cardOf(id);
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
}
