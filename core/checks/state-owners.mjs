// core/checks/state-owners.mjs：一条检查。
// 一片状态只有一个写者：字段写者都在 core/replay/owners.mjs 的声明之内。
//
// 一条检查只读事实（重放出来的 doc + 盘上的目录快照），只交回 pass/fail/na 与一句诊断。
import { OWNERS } from "../replay/owners.mjs";
import { startsWithChannel } from "./shared.mjs";

export const check = {
    id: "state-owners",
    title: "一片状态只有一个写者",
    capability: "「它现在是什么」能在一个地方读到",
    fix: "把那次赋值移进声明的那个模块（facts/<实体>-state.mjs）；确实该有两个写者，就登记进 core/replay/owners.mjs 并写清为什么",
    // 概念不是从名字读出来的，是从「谁写这片状态」推出来的。一个字段散在五六处赋值时，
    // 没有任何文件能回答「它现在是什么」——拆分挡不住这件事，只有声明加检查能挡。
    only: "self",
    judge: ({ tree }) => {
      if (!tree) return { verdict: "na", detail: "这次没带目录快照" };
      const bad = [];
      for (const [file, fields] of Object.entries(tree.writes ?? {})) {
        if (!file.startsWith("core/") && !startsWithChannel(file)) continue;
        for (const field of fields) {
          const allowed = OWNERS[field];
          if (!allowed) continue;
          if (!allowed.map((one) => "core/" + one).includes(file)) bad.push(file + " 写了 " + field);
        }
      }
      if (bad.length === 0) return { verdict: "pass", detail: "字段写者都在声明之内" };
      return { verdict: "fail", detail: bad.slice(0, 6).join("；") + (bad.length > 6 ? "（共 " + bad.length + " 处）" : "") };
    },
  };
