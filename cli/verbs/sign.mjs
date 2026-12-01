import { parse, fail, guard, transact, targetSession, nextId, show } from "../session.mjs";

// 签收只在面板上按：账本上必须读得出「人按的」——程序跑的命令与人在页面上按的那一下，
// 落款要分得开。命令行这条路留一句指路。
//
// 另一件是「把这一期搁下」：不签收，也不再往里加活，理由写在账本上。
// 它与人按不按无关——它是当事人（或替当事人做决定的那一位）说「这一期到此为止」，
// 所以命令面要走得通：deed sign --shelve --why "…"。
export default function sign(argv) {
  const { flags } = parse(argv, "sign");
  guard(() => {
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
