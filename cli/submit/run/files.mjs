// cli/submit/run/files.mjs：「看：<路径> 里写着「那句话」」——打开文件就能核，不用跑命令。
//
// 文件不在、或者那句话不在：这一条交付就不成立（作者自己起的标题不等于写进去了）。
import fs from "node:fs";
import path from "node:path";

import { ROOT, fail } from "../../session.mjs";
import { fileChecks } from "../../submit-body.mjs";

// 交回真跑过的那几条：账本里要留下「这条说法是怎么核的」，不然它只是话。
export const runFileChecks = (item) => {
  const list = fileChecks(item.criteria ?? "");
  if (process.env.DEED_DEBUG_CHECK) console.error("[check]", item.id, JSON.stringify(item.criteria), "->", list.length);
  const done = [];
  for (const one of list) {
    const full = path.join(ROOT, one.path);
    if (!fs.existsSync(full))
      fail(item.id + " 的标准指着「" + one.path + "」，这个文件不在工作区里：标准要指一份交得出来的文件");
    const text = fs.readFileSync(full, "utf8");
    if (!text.includes(one.want))
      fail(item.id + " 的标准说「" + one.path + "」里写着「" + one.want + "」，实际没有：先把那句话写进去，或者改标准");
    done.push({ path: one.path, want: one.want });
  }
  return done;
};