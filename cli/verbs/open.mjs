// open: 开一份新档案，并把焦点移过去。
//
// 档案是显式对象：编号由账本给（S01、S02…），开出来就聚焦到它；此后每一条写动作都落在
// 焦点那一份上。目录名先只有编号，定名之后跟着改（deed session --name "…"）。
// 带着 --goal 开：目标和开档是同一条链上的两句话，分两次问只是多一步。两笔各自成行——
// 开档要先把这一份写进账本，目标句才有一个能指过去的名字。
//
// 一个动作一个模块（cli/verbs/open/*.mjs）：这个文件只做分派。先问「归哪一期」（target.mjs），
// 再问「写下去怎么说」（create.mjs）；带目标句的那一支再交给 goal.mjs。
import { parse, guard } from "../session.mjs";
import target from "./open/target.mjs";
import create from "./open/create.mjs";

export default function open(argv) {
  const { flags } = parse(argv, "open");
  const text = String(flags.goal ?? "").trim();
  guard(() => {
    const { phase, before } = target(flags);
    create({ flags, phase, before, text });
  });
}
