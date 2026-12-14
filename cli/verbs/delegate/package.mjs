// cli/verbs/delegate/package.mjs：--prompt 与 --spawn 这一路——先拒绝，再把任务包交出去。
import path from "node:path";
import { ROOT, fail } from "../../session.mjs";
import { promptOf } from "./prompt.mjs";
import stage from "./stage.mjs";

export default function packageOf({ flags, session, take, rows }) {
  if (!take) fail("现在没有接收交付的段：任务包只能绑定当前那一段");
  if (rows.length === 0) fail("这一段没有可派的活：先 deed plan/submit 写几条，或指定 --task T1");
  const worker = String(flags.worker ?? "").trim();
  if (!worker) fail("交给 worker 要写他是谁：--worker W1");
  const prompt = promptOf(session, take.id, rows, worker);
  if (!flags.spawn) {
    console.log(prompt);
    return;
  }
  const file = stage({ session, take, worker, rows, prompt });
  console.log("已交给适配器 · " + session.id + " · " + take.id + " · " + worker + " · " + path.relative(ROOT, file).split(path.sep).join("/"));
}
