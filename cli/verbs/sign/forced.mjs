// cli/verbs/sign/forced.mjs：--force。当事人明确开口时代签一次：先提醒（要 --yes），再记 forced:true。
import { fail, show, targetSession, transactMany } from "../../session.mjs";
import { appendNext } from "./next.mjs";
import { titleOf } from "./title.mjs";

export default function forced({ flags }) {
  if (!flags.words) fail('强制签收要写下当事人的原话：--words "…"');
  if (!flags.yes)
    fail(
      '这一条会替当事人签收：账本记一条 by:"user"、via:"cmd"、forced:true，并写下这句原话：' + String(flags.words) + "\n" +
        "  只有当事人明确让你代签时才执行。确认之后加 --yes 再跑一次；不加就什么也不记。",
    );
  let opened = null;
  const { doc } = transactMany(flags, (doc0) => {
    const one = targetSession(doc0, flags);
    if (one.closeKind) fail("这一期已经结束了：" + one.id);
    const at = new Date().toISOString();
    const events = [{
      k: "sign", s: one.id, title: titleOf(one),
      words: String(flags.words), forced: true, by: "user", via: "cmd", at,
    }];
    opened = appendNext(doc0, events);
    return events;
  });
  show(doc);
  console.log("强制签收 · 账本记下 via:\"cmd\"、forced:true，原话：" + String(flags.words) + (opened ? " · 已开下一期 " + opened : ""));
}
