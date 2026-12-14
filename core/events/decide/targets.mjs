// events/decide/targets: 每一格各自要交代什么——已定带凭什么与反例，未定带卡在哪，已否带重提的条件。
import { need } from "../shape.mjs";

// 一张表，一个问题：target 说落进哪一格，那一格自己回答「写这一格的人漏了什么」。
// 表的顺序就是拒绝消息里印出来的顺序（main / decided / open / rejected / overturn / close）。
const SHAPES = {
  main: (ev) => {
    need(ev, "text");
  },
  // 已否与已定都要留下「为什么」——四格里最容易被写空的两格，也正是最贵的两格。
  decided: (ev) => {
    need(ev, "text");
    if (!String(ev.why ?? "").trim()) throw new Error("已定要说清凭什么：why 不能空");
    if (!String(ev.counter ?? "").trim()) throw new Error("已定要说清反例：counter 不能空（想不出反例就写「还没想到」）");
  },
  open: (ev) => {
    need(ev, "text");
    if (!String(ev.stuck ?? "").trim()) throw new Error("未定要说清卡在哪：stuck 不能空");
  },
  rejected: (ev) => {
    need(ev, "text");
    if (!String(ev.why ?? "").trim()) throw new Error("已否要说清为什么否：why 不能空");
    if (!String(ev.revive ?? "").trim()) throw new Error("已否要说清什么条件下可以重新提：revive 不能空");
  },
  overturn: (ev) => {
    need(ev, "id");
    if (!String(ev.why ?? "").trim()) throw new Error("推翻一条已定要说清为什么：why 不能空");
  },
  close: (ev) => {
    need(ev, "id");
  },
};

export const TARGETS = Object.keys(SHAPES);

export const targetShape = (ev) => SHAPES[ev.target](ev);
