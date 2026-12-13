// events/session: 一期怎么开、怎么结束；项目声明与审查设置的改动也在这里。
import { need, MEANING, meaningOf } from "./shape.mjs";

// shelve 只读（`deed sign --shelve` 撤了）。goal.set 有两个入口——`deed goal` 与清单第一行——写的是同一条事实，读的地方只有一处。
export const KINDS = ["config.change","sign","shelve","goal.set","session.name","session.open","focus"];

export const VALIDATE = {
  "config.change": (ev, meaning) => {
      need(ev, "key");
      if (ev.to === undefined) throw new Error("事件 config.change 缺少 to");
      need(ev, "why");
      return;
  },
  "sign": (ev, meaning) => {
      const forced = meaningOf(ev) >= MEANING.forcedSign && ev.forced === true;
      if (meaningOf(ev) >= MEANING.gates || forced) {
        need(ev, "by");
        // 强制签收是用户自己的决定（D9）：它也从命令行走，所以记 via 说明不是面板上按的。
        const asked = meaningOf(ev) >= MEANING.askedVia && ev.via === "ask";
        // 第 58 版起，工作区把签收交给命令面时（deed settings sign agent），行的 by 是 agent、
        // forced 是 false。它不是强制签收：闸开着才写得下来，by 也写明是 agent 记的。
        const declared = meaningOf(ev) >= MEANING.agentSign && ev.by === "agent" && ev.forced !== true;
        const allowed = (forced ? ["panel", "cmd"] : ["panel"]).concat(asked ? ["ask"] : []).concat(declared ? ["cmd"] : []);
        if (!allowed.includes(ev.via)) throw new Error('sign 只在面板上按：via 要写 "panel"' + (forced ? '（强制签收也可以走命令行：via 写 "cmd"）' : ""));
      }
      // 原话是可选的注脚：签收记的是「谁、什么时候」。从前这里用 need()，空串被当成缺字段，
      // 于是「不写字」在面板上根本签不了——闸开着，按下去只回一句「事件 sign 缺少 words」。
      if (typeof ev.words !== "string")
        throw new Error("事件 sign 的 words 要写成一串字：没有原话也写 \"\"，字段要在（签收记的是谁、什么时候）");
      need(ev, "title");
      return;
  },
  "shelve": (ev, meaning) => {
      need(ev, "why");
      return;
  },
  // 名字是给检索用的：太长就不是名字了，是又一句目的。
  "session.name": (ev, meaning) => {
      if (meaningOf(ev) < MEANING.sessionName)
        throw new Error("session.name 是含义第 " + MEANING.sessionName + " 版才有的事件：v 要写 " + MEANING.sessionName);
      need(ev, "text");
      need(ev, "by");
      const text = String(ev.text).trim();
      if (text === "") throw new Error("名字不能是空的");
      if (text.length > 40) throw new Error("名字要短：四十字以内——长过这个，它就是另一句目的，不是名字");
      return;
  },
  "goal.set": (ev, meaning) => {
      need(ev, "text");
      need(ev, "by");
      return;
  },
  // 开一份档案：编号由账本给（调用方从 nextSessionId 取），这里只核形状。
  "session.open": (ev, meaning) => {
      if (meaningOf(ev) < MEANING.archives)
        throw new Error("session.open 是含义第 " + MEANING.archives + " 版才有的事件：v 要写 " + MEANING.archives);
      need(ev, "id");
      if (!/^S\d{2,}$/u.test(String(ev.id))) throw new Error("档案编号要写成 S01、S02 这样的形状");
      if (ev.phase !== undefined) {
        if (meaningOf(ev) < MEANING.roadmap)
          throw new Error("session.open 带 phase 是含义第 " + MEANING.roadmap + " 版才有的事件：v 要写 " + MEANING.roadmap);
        if (!/^P\d{1,}$/u.test(String(ev.phase)))
          throw new Error("计划段编号要写成 P1、P2 这样的形状：编号是一层，分支写进 dependsOn 或标题");
      }
      return;
  },
  // 焦点：同时只有一份，写动作只落在它上面。
  "focus": (ev, meaning) => {
      if (meaningOf(ev) < MEANING.archives)
        throw new Error("focus 是含义第 " + MEANING.archives + " 版才有的事件：v 要写 " + MEANING.archives);
      need(ev, "id");
      return;
  },
};
