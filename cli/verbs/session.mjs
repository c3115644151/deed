// 会话：档案库的概览，以及「给这一期起名字 / 换焦点」这两件事。
//
// 三条路都在一个动词下面（从前是 sessions / name / focus 三个）：它们是同一件事的三个动作——
// 看有哪些档案、给其中一份一个名字、把焦点挪到其中一份。读者不必先记住三个动词。
//   deed session            档案库概览：活跃、等签收、归档三段（和从前 deed sessions 一样）
//   deed session S02        把焦点移到这份档案（和从前 deed focus S02 一样）
//   deed session --name "…" 给这一期（或 --session S02 点名那一期）起名字
//
// 不带 --name、带一个 S 开头的号，就是「聚焦」；这正好是 focus 那条路，所以旧写法不用背新的。
//
// 一个动作一个模块（cli/verbs/session/*.mjs）：这个文件只做分派——概览（overview）、改名（rename）、
// 换焦点（focus）。「这个号指的是哪一份档案」只有一处（id.mjs），改名与聚焦都问它。
import { load, parse } from "../session.mjs";
import overview from "./session/overview.mjs";
import rename from "./session/rename.mjs";
import focus from "./session/focus.mjs";
import { ID } from "./session/id.mjs";

export default function session(argv) {
  const { flags, words } = parse(argv, "session");
  const head = String(words[0] ?? "").trim();
  if (flags.name !== undefined || flags.rename !== undefined) return rename({ flags, words });
  if (ID.test(head) || flags.session !== undefined) return focus({ flags, head });
  return overview(load().doc, flags);
}
