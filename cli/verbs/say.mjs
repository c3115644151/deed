import { sessionById } from "../../core/mechanisms/executors/session.mjs";
import { userTurns } from "../../core/facts/turns.mjs";
import { ROOT, parse, transact, fail, guard, load } from "../session.mjs";
import { fromFlag, saidWords } from "../say/source.mjs";

// 一轮 = 人说的那句话，入口只有一条：宿主的钩子（--from <origin>:<会话>:<消息号>）。
// agent 不替人记话——记成轮次会让账本读起来像两个人在谈；没有钩子的工作区就没有原文，
// 这件事由 deed state 说出来，不由一个命令补上。
// 同一个消息号交来两次（钩子重启）只认第一次。
export default function say(argv) {
  const { flags, words } = parse(argv, "say");
  const from = fromFlag(flags.from);
  if (!from) fail("原文只由宿主的钩子交来：deed say --from <宿主>:<会话>:<消息号>（原文走 stdin）；没有钩子时对话不进账本");
  const said = saidWords(words).trim();
  if (!said) fail("这一轮说了什么要写成一句话：钩子把原文从 stdin 交来");
  guard(() => {
    // 同一句话交来两次：账本里已经有这个 mid，就不再记第二遍。
    const { events } = load();
    const seen = events.find((one) => one.k === "turn" && one.mid === from.mid);
    if (seen) {
      console.log("这一轮已经记过 · " + from.origin + " · " + from.mid);
      return;
    }
    const { doc, ev } = transact(flags, () => ({
      k: "turn",
      s: flags.session ?? null,
      who: "user",
      said,
      // 主人在客户端那一侧就已经存在（DEED_OWNER），不由我声明。
      ...(process.env.DEED_OWNER ? { own: process.env.DEED_OWNER } : {}),
      via: "hook",
      origin: from.origin,
      mid: from.mid,
    }));
    const one = sessionById(doc, ev.s);
    console.log("已记一轮 · 档案 " + one.id + " · 第 " + userTurns(one).length + " 轮 · " + from.origin);
    void ROOT;
  });
}
