// 一条交付指着哪些路径：它碰过的那些、此刻还是普通文件的。
// 从前这里还称字节（weigh）与算内容指纹（prints），两样都撤了：
// 审查不判字节——文件一直在变，绝大部份任务都会被下一个任务的改动弄旧；
// 「审查期间动过没有」也已经由冻结保证，段在那段时间收不了交付。
import fs from "node:fs";
import path from "node:path";


export function pathsOf(root, changed) {
  const out = [];
  for (const one of changed) {
    const full = path.join(root, one);
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) continue;
    out.push({ path: one });
  }
  return out;
}
