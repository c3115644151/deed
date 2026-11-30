import { parse, load, targetSession } from "../session.mjs";

// 四格：讨论里「现在定到哪了」的全部。几十行，agent 每轮开头读它，不读原文。
//
// 它不回答「谁说了什么」（那在账本里，按轮调），只回答三件事：
//   主线是什么、已经定了哪几条（凭什么、反例是什么）、还剩什么没定（卡在哪）。
// 已否单独一栏：它不挡任何事，但它让一个被否掉的方案不会原样回来。
export default function brief(argv) {
  const { flags } = parse(argv, "brief");
  const { doc } = load();
  const session = targetSession(doc, flags);
  const standing = session.decided.filter((one) => one.overturnedAt === null);
  const overturned = session.decided.filter((one) => one.overturnedAt !== null);
  const opens = session.opens.filter((one) => one.resolvedAt === null);
  console.log("==" + session.id + " 的讨论 ==");
  console.log("主线 · " + (session.main ? session.main.text + "（第 " + session.main.round + " 轮）" : "（还没写）deed decide \"这件事要定成什么\" --main"));
  console.log("");
  console.log("已定 · " + standing.length + " 条");
  for (const one of standing) {
    console.log("  " + one.id + " " + one.text);
    console.log("     凭什么：" + one.why);
    console.log("     反例：" + one.counter);
  }
  if (overturned.length) {
    console.log("推翻过的 · " + overturned.length + " 条");
    for (const one of overturned) console.log("  " + one.id + " " + one.text + "（为什么推翻：" + one.overturnedWhy + "）");
  }
  console.log("");
  console.log("未定 · " + opens.length + " 条");
  for (const one of opens) console.log("  " + one.id + " " + one.text + "（卡在：" + one.stuck + "）");
  console.log("");
  console.log("已否 · " + session.rejects.length + " 条");
  for (const one of session.rejects) {
    console.log("  " + one.id + " " + one.text);
    console.log("     为什么否：" + one.why);
    console.log("     什么条件下可以重新提：" + one.revive);
  }
}
