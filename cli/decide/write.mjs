// cli/decide/write: 四格里落哪一格、那一格缺了什么要说清。动词只转手到这里。
import { fail, load, targetSession, transact } from "../session.mjs";
import { closeRow, decidedRow, mainRow, openRow, overturnRow, rejectedRow } from "./rows.mjs";

const REQUIRED = [
  ["overturn", "why", '推翻一条已定要说清为什么：--why "…"'],
  ["reject", "why", '已否要说清为什么否：--why "…"'],
  ["reject", "revive", '已否要说清什么条件下可以重新提：--revive "…"'],
  ["open", "stuck", '未定要说清卡在哪：--stuck "缺一个事实 / 缺一个决定 / 等外部"'],
  ["why", "why", '已定要说清凭什么：--why "依据是什么"'],
  ["counter", "counter", '已定要说清反例：--counter "什么情况下这条不成立"（想不出就写「还没想到」）'],
];

// 每一格要带什么，这里先说一遍（事件校验还会再说一遍——命令行与面板走同一条，这里只是先说人话）。
const insist = (flags) => {
  for (const [flag, key, message] of REQUIRED) {
    if (flags[flag] && !flags[key]) fail(message);
  }
};

const pick = (flags, doc, session, text) => {
  if (flags.overturn) return ["overturn", overturnRow(flags, session), (it) => "推翻 · " + it.id + " · " + it.text + "（为什么：" + it.overturnedWhy + "）", (after) => after.decided];
  if (flags.close) return ["close", closeRow(flags, session), (it) => "结掉 · " + it.id + " · " + it.text, (after) => after.opens];
  if (flags.main) return ["main", mainRow(flags, session, text), (it) => "主线 · 第 " + it.round + " 轮 · " + it.text, (after) => [after.main]];
  if (flags.open) return ["open", openRow(doc, flags, session, text), (it) => "未定 · " + it.id + " · " + it.text + "（卡在：" + it.stuck + "）", (after) => after.opens];
  if (flags.reject) return ["reject", rejectedRow(doc, flags, session, text), (it) => "已否 · " + it.id + " · " + it.text + "（为什么否：" + it.why + " · 可再提：" + it.revive + "）", (after) => after.rejects];
  return ["decided", decidedRow(doc, flags, session, text), (it) => "已定 · " + it.id + " · " + it.text + "（凭什么：" + it.why + " · 反例：" + it.counter + "）", (after) => after.decided];
};

export function writeDecide(flags, text) {
  const { doc } = load();
  const session = targetSession(doc, flags);
  if (!flags.overturn && !flags.close && !text)
    fail('要说一句：deed decide "已经定下来的那一句" --why "凭什么" --counter "反例"');
  insist(flags);
  const [, row, line, listOf] = pick(flags, doc, session, text);
  const after = transact(flags, () => row).doc.sessions.find((it) => it.id === session.id);
  const pool = listOf(after);
  const one = row.id ? pool.find((it) => it.id === row.id) : pool[0];
  console.log(line(one));
}
