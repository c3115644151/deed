import { parse, fail, guard, transact, targetSession, nextId, show } from "../session.mjs";
import { currentSession } from "../../core/policy/session.mjs";
import { printNotices } from "../../lib/notices.mjs";
import { ROOT } from "../session.mjs";
import { gatesOf } from "../../core/policy/gates.mjs";
import { signNotes } from "../../core/policy/sign/notes.mjs";

// 签收只在面板上按：账本上必须读得出「人按的」——程序跑的命令与人在页面上按的那一下，
// 落款要分得开。命令行这条路留一句指路。
//
// 另一件是「把这一期搁下」：不签收，也不再往里加活，理由写在账本上。
// 它与人按不按无关——它是当事人（或替当事人做决定的那一位）说「这一期到此为止」，
// 所以命令面要走得通：deed sign --shelve --why "…"。
export default function sign(argv) {
  const { flags } = parse(argv, "sign");
  guard(() => {
    // 强制签收（D9）：当事人明知还有没结清的，也要把这一期收掉。它带着标记留在案上：
    // 此后不再往里交活，但账本上读得出「这不是一次干净的签收」。
    if (flags.force && !flags.shelve) {
      if (!flags.words) fail("强制签收要写下当事人那句原话：--words \"…\"");
      const { doc } = transact(flags, (doc0) => {
        const one = targetSession(doc0, flags);
        if (one.closeKind) fail("这一期已经结束了：" + one.id);
        const at = new Date().toISOString();
        return {
          k: "sign", s: one.id, title: one.title ?? one.goal?.text ?? "（没写名字的一期）",
          words: String(flags.words), forced: true, by: "user", via: "cmd", at,
        };
      });
      show(doc);
      console.log("强制签收 · 这一期到此为止（还带着没结清的条目，标记留在账本上）：" + String(flags.words));
      return;
    }
    // 人在对话里答的那一句：agent 把问题问出去、人答了，把那句原话记下来。
    // 面板上按的那一下仍然是唯一另一个入口，账本上两者分得开（via:"ask" 与 "panel"）。
    if (flags.said && !flags.shelve && !flags.force) {
      const { doc } = transact(flags, (doc0) => {
        const one = targetSession(doc0, flags);
        const gate = gatesOf(doc0, doc0.config).sign;
        if (!gate.open) fail(gate.why);
        const at = new Date().toISOString();
        return {
          k: "sign", s: one.id, title: flags.title ?? gate.title, words: String(flags.said),
          by: "user", via: "ask", at,
        };
      });
      show(doc);
      console.log("签收 · 这一期到此为止：" + String(flags.said) + "（人在对话里答的）");
      for (const note of signNotes(currentSession(doc))) console.log("  " + note);
      printNotices(ROOT, currentSession(doc), "sign");
      return;
    }
    if (!flags.shelve)
      fail(
        "签收不在命令行做：打开面板（deed panel）在验收屏写下那句原话、按下「签收这一期」。\n" +
          "  账本上会记下谁、什么时候、说了什么；这一行只有一个来源。\n" +
          "  要把这一期搁下（不签收，也不再往里加活）：deed sign --shelve --why \"为什么\"",
      );
    if (!flags.why) fail("搁下这一期要写清为什么：--why \"…\"——账本上只留这一句给后面的人");
    const { doc } = transact(flags, (doc0) => {
      const one = targetSession(doc0, flags);
      if (one.closeKind) fail("这一期已经结束了：" + one.id);
      const at = new Date().toISOString();
      return { k: "shelve", s: one.id, why: String(flags.why), by: "user", at };
    });
    show(doc);
    console.log("搁下 · 这一期到此为止：" + String(flags.why));
  });
}
