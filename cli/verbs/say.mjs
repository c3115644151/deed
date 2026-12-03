import { sessionById } from "../../core/policy/session.mjs";
import { userTurns } from "../../core/facts/turns.mjs";
import { memoReminder } from "../../lib/memo.mjs";
import { ROOT, parse, transact, fail, guard, load } from "../session.mjs";
import { fromFlag, saidWords } from "../say/source.mjs";

// 一轮 = 你和用户之间的一轮对话。said 是位置参数：这个动作只说一件事，
// 给它一个开关只会让"到底说了什么"分成两处。who 也不再开放——我自己的进展
// 记在交付记录（submit）与结论（review）里，记成轮次是把自言自语装成对话。
//
// 原文也可以由宿主的钩子交来（--from <origin>:<会话>:<消息号>）：那时话仍是人说的
// （who:"user"），只是通道写着 hook。同一句话交来两次，按 mid 认出第一次，不再记第二遍。
export default function say(argv) {
  const { flags, words } = parse(argv, "say");
  const from = fromFlag(flags.from);
  const said = saidWords(words).trim();
  if (!said) fail('这一轮说了什么要写成一句话：deed say "…"（没有位置参数时读 stdin）');
  guard(() => {
    if (from) {
      // 同一句话交来两次：账本里已经有这个 mid，就不再记第二遍。
      const { events } = load();
      const seen = events.find((one) => one.k === "turn" && one.mid === from.mid);
      if (seen) {
        console.log("这一轮已经记过 · " + from.origin + " · " + from.mid);
        return;
      }
    }
    const before = load().doc.sessions.length;
    const { doc, ev } = transact(flags, () => ({
      k: "turn",
      s: flags.session ?? null,
      who: "user",
      said,
      // 主人在客户端那一侧就已经存在（DEED_OWNER），不由我声明。
      ...(process.env.DEED_OWNER ? { own: process.env.DEED_OWNER } : {}),
      ...(from ? { via: "hook", origin: from.origin, mid: from.mid } : {}),
    }));
    const one = sessionById(doc, ev.s ?? doc.sessions[doc.sessions.length - 1].id);
    console.log("已记一轮 · 会话 " + one.id + " · 第 " + userTurns(one).length + " 轮" + (from ? " · " + from.origin : ""));
    // 新开一期的那一刻提一次备忘：这是唯一提它的地方（D69）。
    if (doc.sessions.length > before) {
      const line = memoReminder(ROOT);
      if (line) console.log(line);
    }
  });
}
