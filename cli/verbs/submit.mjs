import { parse, guard, load } from "../session.mjs";
import { drySubmit } from "../submit/dry.mjs";
import prepare from "./submit/prepare.mjs";
import optsOf from "./submit/opts.mjs";
import batch from "./submit/batch.mjs";

// 这个 verb 只做记账：读盘、真跑 --run 与 期望、写账本、重画清单、印话。
// 清单到事件的翻译（顺序、段号、每一条落什么、拒在哪一句）在 cli/submit-body.mjs。
//
// 一个动作一个模块（cli/verbs/submit/*.mjs），这个文件只按顺序问五件事：清单这一面落不落得下去
// （prepare）、--run 与 --check 怎么说（opts）、要不要只看不记（dry，走 cli/submit/dry.mjs），
// 这一批真跑与真记（batch：claiming 量数、apply 记账），记完怎么说（land）。
export default function submit(argv) {
  const { flags } = parse(argv, "submit");
  guard(() => {
    const prep = prepare(flags);
    if (!prep) return;
    const { command, expectExit, dry } = optsOf(flags);
    if (dry) return drySubmit({ plan: prep.plan, doc: load().doc, flags });
    batch({ flags, file: prep.file, plan: prep.plan, command, expectExit });
  });
}
