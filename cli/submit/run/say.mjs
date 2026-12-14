// cli/submit/run/say.mjs：跑过的是什么、退出几比几——当场的那一句回执。
//
// 这一句是「可复核」这个词的出处；复用同一份字节上跑过的那次时明说复用。
export const sayRun = (observed, { reused = false } = {}) => {
  if (!observed) return;
  const counts =
    observed.tests === null
      ? ""
      : " · " + observed.pass + "/" + observed.tests + " 通过" + (observed.fail ? "，失败 " + observed.fail : "");
  // 预期非零时不写「通过」，写「预期」：读的人要知道这个数是这一条要的，不是捡来的。
  const expected = Number(observed.expectExit ?? 0);
  const exit = "退出 " + observed.exit + (expected !== 0 && observed.exit === expected ? "（预期）" : "");
  console.log("  运行 · " + observed.command + " · " + exit + counts + (reused ? " · 复用同一份字节上跑过的那次" : ""));
  if (observed.tail) console.log("      " + observed.tail);
};