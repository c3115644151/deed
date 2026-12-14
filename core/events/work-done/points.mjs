// events/work-done/points: 一条交付指着什么——答案只有一份，命令行与重放问的是同一个函数。
// 一条交付指着什么：量到的改动（改/删了文件），或一条当场能跑出来的现象（期望：命令 => 要看到的话）。
// 这句话从前只写在 cli/submit/delivery.mjs 里——只绑住了那一个写者：手写一行、或别的通道写出的
// 空交付，重放照收。现在这条规矩在这里，命令行那侧调同一个函数，只说人话。
export const pointsAt = (one) =>
  // 检查点：这一条的范围由两个 sha 之间量出来，交付自己不再需要「自述碰过什么」。
  Boolean(one?.ck?.sha) ||
  (Array.isArray(one?.files) && one.files.length > 0) ||
  (Array.isArray(one?.changed) && one.changed.length > 0) ||
  (Array.isArray(one?.expects) && one.expects.length > 0) ||
  // 早的交付记一个文件（path + digest），或者只记一次当场跑过的命令——两种都指着什么。
  Boolean(one?.path) ||
  Boolean(one?.run);
