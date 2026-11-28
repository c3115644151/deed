// cli/command.mjs：一条命令的样子只写一次。
// 每个动词都要重复四件事——认开关、拦住被拒的、记账前重放、说完话报下一步。
// 这四件事与「这个动词做什么」无关，收到这里：动词只写 build（文档 + 开关 → 事件）与 say（事件 → 人话）。
import { nextAction } from "../core/policy/step.mjs";
import { guard, parse, transact, transactMany, load } from "./session.mjs";

// 落完账之后印下一步：这一步只有一处，别让每个动词自己拼三行。
export const nextLine = (doc) => {
  const step = nextAction(doc, doc.config);
  console.log("  下一步 · " + step.who + " · " + step.what + "：" + step.text);
  console.log("  " + step.command);
};

// 写命令（一条事件）：build 拿当前文档与开关，返回这一条事件；say 拿到落好的事件。
// next: true 只给那些会改变局面的动词——别让每条命令都在喊下一步。
// head: true 的动词，第一个位置参数是「这一行指的是哪一条」（deed point P1 新内容）。
// 它先被摘下来再认开关，否则 P1 会被当成又一个词。
export const write = (verb, { build, say, next = false, head = false }) =>
  function command(argv) {
    const first = head ? argv[0] : undefined;
    const { flags, words } = parse(head ? argv.slice(1) : argv, verb);
    guard(() => {
      const { doc, ev } = transact(flags, (doc0) => build(doc0, flags, words, first));
      say(ev, doc, flags, words);
      if (next) nextLine(doc);
    });
  };

// 写命令（多条事件）：一次记账里落好几条时用它（submit 那一类）。
export const writeMany = (verb, { build, say, next = false }) =>
  function command(argv) {
    const { flags, words } = parse(argv, verb);
    guard(() => {
      const { doc, evs } = transactMany(flags, (doc0) => build(doc0, flags, words));
      say(evs, doc, flags, words);
      if (next) nextLine(doc);
    });
  };

// 读命令：只重放、打印。它拿不到 transact——读命令不该有机会改账本。
export const read = (verb, run) =>
  function command(argv) {
    const { flags, words } = parse(argv, verb);
    guard(() => {
      const { doc, events } = load();
      run({ doc, events, flags, words });
    });
  };
