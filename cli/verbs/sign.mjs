import { parse, fail, guard, load, transactMany, targetSession, show } from "../session.mjs";
import { enabledOf } from "../../core/mechanisms/state.mjs";
import { archiveEvent } from "../../core/mechanisms/executors/archive.mjs";
import { signGate } from "../../core/mechanisms/executors/sign.mjs";
import { ROOT } from "../session.mjs";

// 签收是人的决定，所以正常只有一个入口：人在面板上按，账本记 via:"panel"。
// 命令行不提供「替人签」的便捷路径——agent 读到的任何一句话都不是当事人的签收。
//
// 唯一的例外由当事人开口：他明确要求 agent 代签时，agent 可以记一条 via:"cmd"、forced:true 的签收，
// 带上当事人的原话。这条路径执行前要先提醒一次（--yes 才真的记账），因为 agent 很容易
// 在没有明确指令时同时把这一期收掉。
//
// 第二条例外由工作区自己定：deed settings sign agent 说的是「这个工作区的签收由 agent 走命令面」。
// 它仍然要先过一次签收闸——该结的没结，闸的话原样交回去；闸开着才记，账本写
// by:"agent"、via:"cmd"、forced:false，读账本的人分得出这不是人按的那一下。
//
// 另一件是「把这一期搁下」：不签收，也不再往里加活，理由写在账本上。
export default function sign(argv) {
  const { flags } = parse(argv, "sign");
  guard(() => {
    const decided = load().doc.config?.sign === "agent";
    if (decided && !flags.force && !flags.shelve && flags.words) {
      let opened = null;
      const { doc } = transactMany(flags, (doc0) => {
        const one = targetSession(doc0, flags);
        // 锁里再问一次：闸看的是这一期此刻的债，不是命令敲下去那一刻的。
        const gate = signGate(doc0, one, doc0.config ?? null);
        if (!gate.open) fail(gate.why);
        const at = new Date().toISOString();
        const events = [{
          k: "sign", s: one.id, title: one.title ?? one.goal?.text ?? "（没写名字的一期）",
          words: String(flags.words), forced: false, by: "agent", via: "cmd", at,
        }];
        if (enabledOf(doc0).has("archive")) {
          const next = archiveEvent(doc0);
          if (next) {
            opened = next.id;
            events.push(next);
          }
        }
        return events;
      });
      show(doc);
      console.log(
        '已签收 · 这个工作区设的是 agent 签收（by:"agent"、via:"cmd"、forced:false）· 原话：' +
          String(flags.words) + (opened ? " · 已开下一期 " + opened : ""),
      );
      return;
    }
    if (flags.force && !flags.shelve) {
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
          k: "sign", s: one.id, title: one.title ?? one.goal?.text ?? "（没写名字的一期）",
          words: String(flags.words), forced: true, by: "user", via: "cmd", at,
        }];
        if (enabledOf(doc0).has("archive")) {
          const next = archiveEvent(doc0);
          if (next) {
            opened = next.id;
            events.push(next);
          }
        }
        return events;
      });
      show(doc);
      console.log("强制签收 · 账本记下 via:\"cmd\"、forced:true，原话：" + String(flags.words) + (opened ? " · 已开下一期 " + opened : ""));
      return;
    }
    if (!flags.shelve)
      fail(
        "签收由人自己做：打开面板（deed panel），在验收屏写下那句原话，按下「签收这一期」。\n" +
          "  账本上会记下谁、什么时候、说了什么——这一个入口是面板。\n" +
          "  当事人明确让你代签：deed sign --force --words \"当事人的原话\" --yes（执行前会再提醒一次）。\n" +
          '  要把这一期搁下：deed sign --shelve --why "为什么"',
      );
    if (!flags.why) fail('搁下这一期要写清为什么：--why "…"——账本上只留这一句给后面的人');
    let opened = null;
    const { doc } = transactMany(flags, (doc0) => {
      const one = targetSession(doc0, flags);
      if (one.closeKind) fail("这一期已经结束了：" + one.id);
      const at = new Date().toISOString();
      const events = [{ k: "shelve", s: one.id, why: String(flags.why), by: "user", at }];
      if (enabledOf(doc0).has("archive")) {
        const next = archiveEvent(doc0);
        if (next) {
          opened = next.id;
          events.push(next);
        }
      }
      return events;
    });
    show(doc);
    console.log("已搁下 · 这一期到此为止：" + String(flags.why) + (opened ? " · 已开下一期 " + opened : ""));
  });
}
