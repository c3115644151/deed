// cli/verbs/sign/by-agent.mjs：这个工作区把签收交给了 agent（deed settings sign agent）。
// 闸仍然先过：该结的没结就把闸的话原样交回去；闸开了才记，账本写 by:"agent"、via:"cmd"、forced:false。
import { signGate } from "../../../core/mechanisms/executors/sign.mjs";
import { fail, show, targetSession, transactMany } from "../../session.mjs";
import { appendNext } from "./next.mjs";
import { titleOf } from "./title.mjs";

export default function byAgent({ flags }) {
  let opened = null;
  const { doc } = transactMany(flags, (doc0) => {
    const one = targetSession(doc0, flags);
    // 锁里再问一次：闸看的是这一期此刻的债，不是命令敲下去那一刻的。
    const gate = signGate(doc0, one, doc0.config ?? null);
    if (!gate.open) fail(gate.why);
    const at = new Date().toISOString();
    const events = [{
      k: "sign", s: one.id, title: titleOf(one),
      words: String(flags.words), forced: false, by: "agent", via: "cmd", at,
    }];
    opened = appendNext(doc0, events);
    return events;
  });
  show(doc);
  console.log(
    '已签收 · 这个工作区设的是 agent 签收（by:"agent"、via:"cmd"、forced:false）· 原话：' +
      String(flags.words) + (opened ? " · 已开下一期 " + opened : ""),
  );
}
