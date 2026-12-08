// events/work-entry: 一条活怎么写进来——加的什么、依据哪一句、标题与标准。
import { need, contextShape } from "./shape.mjs";

export const KINDS = ["task.add","task.context","task.title","task.criteria","task.background"];

export const VALIDATE = {
  "task.add": (ev, meaning) => {
      need(ev, "id");
      need(ev, "title");
      need(ev, "criteria");
      if (ev.order !== undefined && (!Number.isInteger(ev.order) || ev.order < 1))
        throw new Error("task.add 的 order 要是不小于 1 的整数：清单上写 先后：1");
      // 条目带着它从哪来的那个号：它是这一条活从哪来的唯一记法。
      // 现在写的是「第 N 轮」；旧账本里的 D（已定）/O（未定）/R（已否）与 I1 照读，不再产生新的。
      if (ev.topic !== undefined && ev.topic !== null && !/^(?:[DOR]\d+|I\d+|第\s*\d+\s*轮)$/u.test(String(ev.topic)))
        throw new Error("task.add 的 topic 要写成 第 N 轮，或旧账本里记过的号（D1 / O1 / R1）：" + ev.topic);
      // 检查点：开工那一刻工作区的样子（一个 git 对象）。没有它就没有范围——
      // 一个工作区能不能用执行层，看的是它能不能拍出这个。
      if (ev.ck !== undefined) {
        if (!ev.ck || typeof ev.ck.sha !== "string" || ev.ck.sha.length < 7)
          throw new Error("task.add 的 ck 要写一个 git 对象：{\"sha\": \"…\"}");
        // from 是量范围的一端：第一条条目没有上一个检查点时，可以是那一棵树。
        if (ev.ck.from !== undefined && (typeof ev.ck.from !== "string" || ev.ck.from.length < 7))
          throw new Error("task.add 的 ck.from 要写一个 git 对象：{\"from\": \"<tree|commit>\"}");
      }
      contextShape(ev);
      return;
  },
  "task.context": (ev, meaning) => {
      need(ev, "id");
      if (ev.source === undefined) throw new Error("task.context 要写一行 依据：");
      contextShape(ev);
      return;
  },
  "task.title": (ev, meaning) => {
      need(ev, "id");
      need(ev, "title");
      return;
  },
  // 后来补写背景：条目立的时候往往还看不清它属于哪盘账，做下去才知道。
  // 它与 task.criteria 一样是「改一条已经写下的东西」，所以都要写理由。
  "task.background": (ev, meaning) => {
      need(ev, "id");
      need(ev, "why");
      if (typeof ev.background !== "string" || ev.background.trim() === "")
        throw new Error("task.background 要把背景写成一句话：这条活为什么在这儿");
      return;
  },
  "task.criteria": (ev, meaning) => {
      need(ev, "id");
      need(ev, "criteria");
      need(ev, "why");
      if (typeof ev.criteria !== "string" || ev.criteria.trim() === "")
        throw new Error("task.criteria 要把标准写成一句话");
      return;
  },
};
