// cli/verbs/settings/write.mjs：改一格——先拒绝（值不对、没写理由），再落一条 config.change，最后写盘上那份镜像。
import { writeConfig } from "../../../lib/store.mjs";
import { ROOT, fail, transact } from "../../session.mjs";
import { configOf, mirrorOf, shown, same } from "./config.mjs";
import { changeOf } from "./change.mjs";

export default function write({ flags, words, doc, key }) {
  const raw = words[1];
  if (raw === undefined) fail("要改成什么：" + key + " 后面再写一个值；例如 " + 'deed settings team solo --why "为什么"');
  const why = String(flags.why ?? "").trim();
  if (!why) fail('改设置要写清为什么：--why "…"（这一改会进账本，谁都能看到）');

  const made = changeOf(doc, key, raw);
  if (same(made.from, made.to)) {
    console.log("没变 · " + key + " 现在就是 " + shown(made.now) + "；账本与 .deed/config.json 都没动");
    return;
  }
  let written = made;
  const { doc: after } = transact(flags, (doc0) => {
    written = changeOf(doc0, key, raw);
    return { k: "config.change", s: null, key: written.key, from: written.from, to: written.to, why, by: "user" };
  });
  writeConfig(ROOT, mirrorOf(after, configOf(after)));
  console.log("已改 · " + key + " · " + shown(written.was) + " → " + shown(written.now) + " · 为什么：" + why + " · 账本与 .deed/config.json 都写了");
  console.log("下一步看 deed state");
}
