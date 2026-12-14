// cli/submit/criterion/expected.mjs：「期望：<命令> => <要看到的话>」这一种写法。
//
// 两半都得有，少一半就不是这条写法。只看前缀：看：后面那句里可能正好引着一行带 => 的命令，
// 按「有没有 =>」分派会把它判成期望。
import { ANCHOR } from "./patterns.mjs";

export function expectedBad(body) {
  const half = /^(.+?)\s*=>\s*(.+)$/u.exec(body);
  if (!half) return "「期望：」要写全：期望：<命令> => <一个数，或一句引号里的字>，中间那个 => 不能省";
  if (half[1].trim() === "" || half[2].trim() === "") return "「期望：」两半都得有：左边一条命令，右边一个数或一句引号里的字";
  // 左边是一条真能敲的命令：带开关（--）、带斜杠的路径，或者空格分开的英文首词 + 参数。
  const cmd = half[1].trim();
  if (!/--|\/|\.(?:mjs|js|ts|json|md|txt)|^[\x20-\x7e]+\s+\S/u.test(cmd))
    return "「期望：」左边要是一条真能敲的命令（" + cmd + " 敲不出来）";
  if (!ANCHOR.test(half[2])) return "「期望：」右边要看到具体的东西（一个数、一句引号里的字）；「" + half[2].trim() + "」看不出发生了什么";
  return null;
}