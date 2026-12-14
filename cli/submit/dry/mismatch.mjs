// cli/submit/dry/mismatch.mjs：标准里那个数与交付行里那个数自相矛盾——不跑命令也看得出来，就在 --check 这一刻说。
//
// 抄错一个数（49 写成 43）就是从这里漏过去的：记账时不比，事后只能作废重开。
export const numberMismatch = (item) => {
  const want = /=>\s*(\d+)\s*(?:pass|tests|通过)/u.exec(item.criteria ?? "");
  const said = /(\d+)\s*\/\s*(\d+)/u.exec(item.claim ?? "");
  if (!want || !said) return null;
  const total = Number(said[2]);
  const pass = Number(said[1]);
  if (Number(want[1]) === pass) return null;
  if (Number(want[1]) === total && pass !== total) return null;
  return item.id + " 的标准说「" + want[1] + " pass」，交付行写的是 " + said[1] + "/" + said[2] + "：两处数不一致，先对一下再记账";
};