// policy/review/drift: 账本里的设置与磁盘上写的是不是同一回事。
// 阈值住在账本里，盘上那份是有人手打的；两者不一致本身就是一件该报出来的事实。

// review 那一格在 §17.4 之后没有读者了，也不再写：旧账本里若有，交给它自己的历史，
// 这里只比现在真的会被读到的两格。
// team / sign 同样是规则（§12.15）：谁能在命令面签收、这个工作区几个执行者，
// 手改镜像会绕开账本，所以它们也算在「文件与账本不一致」里。
const CONFIG_KEYS = ["gates", "board", "team", "sign"];
const sameValue = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);


// The threshold lives in the ledger; the file on disk is what someone typed.
// Where the two disagree, the difference is the fact worth reporting: a gate
// that was loosened by editing a file never became a decision.
export function configDrift(ledger, disk) {
  const found = [];
  for (const key of CONFIG_KEYS) {
    const left = ledger?.[key] ?? null;
    const right = disk?.[key] ?? null;
    if (!sameValue(left, right)) found.push({ key, ledger: left, disk: right });
  }
  return found;
}
