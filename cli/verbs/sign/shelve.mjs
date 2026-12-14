// cli/verbs/sign/shelve.mjs：--shelve。不签收、也不再往里加活：账本上只留那一行理由。
import { fail, show, targetSession, transactMany } from "../../session.mjs";
import { appendNext } from "./next.mjs";

export default function shelve({ flags }) {
  if (!flags.why) fail('搁下这一期要写清为什么：--why "…"——账本上只留这一句给后面的人');
  let opened = null;
  const { doc } = transactMany(flags, (doc0) => {
    const one = targetSession(doc0, flags);
    if (one.closeKind) fail("这一期已经结束了：" + one.id);
    const at = new Date().toISOString();
    const events = [{ k: "shelve", s: one.id, why: String(flags.why), by: "user", at }];
    opened = appendNext(doc0, events);
    return events;
  });
  show(doc);
  console.log("已搁下 · 这一期到此为止：" + String(flags.why) + (opened ? " · 已开下一期 " + opened : ""));
}
