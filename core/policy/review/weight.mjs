// policy/review/weight: 这条交付称得出多大吗。称不出来的按「说不清」算——零字节不是放行。
//
// 这里原来还有三把尺（文件数 > 5、字节 > 20000、跨 > 2 个顶层目录 → 要审）。这个账本
// 四十九次提交、八十一份清单里，它们一次也没命中：所有免审都是路径给的（docs/**、*.md），
// 没有一次是因为「改动小」。三把从没量中过的尺先撤掉，真要按规模审就写 review.required。
//
// 撤掉的只是阈值，「说不清多大」这一条留下——它挡的是一件真事：
// 删掉一个文件，它原来多大交付那一刻已经称不出来，记成 0 字节就等于说「删掉三十 KB 不算大」。

export function weighedUp(task) {
  // 交付自己记下、却没称过的文件，就是说不清多大：按要审算，别按 0 字节放行。
  // 只声明过、这次没交付到的不算——路径本身已经把话说了。
  const pinned = [...new Set((task.evidence ?? []).flatMap((proof) => (proof.files ?? []).map((one) => one.path)))];
  if (pinned.some((file) => !Number.isFinite(task.sizes?.[file]))) return true;
  // 交付真的碰过、却没有重量的路径：删掉的东西原来多大，交付那一刻已经称不出来了。
  const unweighed = (task.changed ?? []).filter((file) => !Number.isFinite(task.sizes?.[file]));
  return unweighed.length > 0;
}
