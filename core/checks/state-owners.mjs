// core/checks/state-owners.mjs：一条检查。
// 一片状态只有一个写者：字段写者都在 core/replay/owners.mjs 的声明之内。
//
// 一条检查只读事实（重放出来的 doc + 盘上的目录快照），只交回 pass/fail/na 与一句诊断。
import { OWNERS, NOT_STATE } from "../replay/owners.mjs";
import { startsWithChannel } from "./shared.mjs";

// 表里的写法有两种：core 里的相对路径（facts/…），或带层全路径（cli/…，给通道那一侧的写者用）。
const full = (one) => (/^(?:core|cli|board|adapters)\//u.test(one) ? one : "core/" + one);

export const check = {
  id: "state-owners",
  title: "一片状态只有一个写者",
  capability: "「它现在是什么」能在一个地方读到",
  fix: "把那次赋值移进声明的那个模块（facts/<实体>-state.mjs）；确实该有两个写者，就登记进 core/replay/owners.mjs 并写清为什么；确实不是账本状态，就写进同一文件的 NOT_STATE 并写清它是什么",
  // 概念不是从名字读出来的，是从「谁写这片状态」推出来的。一个字段散在五六处赋值时，
  // 没有任何文件能回答「它现在是什么」——拆分挡不住这件事，只有声明加检查能挡。
  // 名字只有三条出路：有主（OWNERS）、交代过它不是状态（NOT_STATE）、或者红。不留第四种。
  only: "self",
  judge: ({ tree }) => {
    if (!tree) return { verdict: "na", detail: "这次没带目录快照" };
    const bad = [];
    // 账本层写了、两头都不在的名字：这不是「只列不判」的那一类，是缺口——
    // 真状态藏在一个没人认的名字底下，比写错人更难查。
    const unexplained = [];
    // 通道与界面自己的局部名：只列出来，不判。逼着人给每个局部变量登记等于往表里塞假行。
    const loose = new Set();
    for (const [file, fields] of Object.entries(tree.writes ?? {})) {
      if (!file.startsWith("core/") && !startsWithChannel(file)) continue;
      for (const field of fields) {
        const allowed = OWNERS[field];
        if (allowed) {
          if (!allowed.map(full).includes(file)) bad.push(file + " 写了 " + field);
          continue;
        }
        if (NOT_STATE[field]) continue;
        if (file.startsWith("core/")) unexplained.push(file + " 写了 " + field);
        else loose.add(field);
      }
    }
    const tail = loose.size === 0 ? "" : "；另有 " + loose.size + " 个名字来自通道与界面（只列不判：" + [...loose].sort().slice(0, 6).join("、") + (loose.size > 6 ? "…" : "") + "）";
    if (bad.length > 0)
      return { verdict: "fail", detail: bad.slice(0, 6).join("；") + (bad.length > 6 ? "（共 " + bad.length + " 处）" : "") + tail };
    if (unexplained.length > 0)
      return {
        verdict: "fail",
        detail: "账本层写了没人交代的字段：" + unexplained.slice(0, 6).join("；") + (unexplained.length > 6 ? "（共 " + unexplained.length + " 处）" : "") + tail,
        fix: "把它登记成某一片状态（OWNERS），或写进 NOT_STATE 说清它不是",
      };
    return { verdict: "pass", detail: "字段写者都在声明之内" + tail };
  },
};