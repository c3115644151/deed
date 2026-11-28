// policy/review/weight: 这条交付称得出多大吗。称不出来的按"说不清"算——零字节不是放行。
import { sizeOf } from "./scale.mjs";


// 称不出规模就不算小：免审是给「数出来确实很小」的改动留的，不是给「说不清多大」的。
// 交付那一刻会替它称（工作区差里那些文件），所以这条只堵老账本和漏称。
export function weighedUp(task, limits) {
  // 交付自己记下、却没称过的文件，就是说不清多大：按要审算，别按 0 字节放行。
  // 只声明过、这次没交付到的不算——路径本身已经把话说了。
  const pinned = [...new Set((task.evidence ?? []).flatMap((proof) => (proof.files ?? []).map((one) => one.path)))];
  if (pinned.some((file) => !Number.isFinite(task.sizes?.[file]))) return true;
  // 交付真的碰过、却没有重量的路径：删掉的东西原来多大，交付那一刻已经称不出来了。
  // 按 0 字节算等于说"删掉三十 KB 不算大"，所以按要审算。只声明、没碰过的不算——
  // 那类路径审查设置管不着，它连一个字节都没动。
  const unweighed = (task.changed ?? []).filter((file) => !Number.isFinite(task.sizes?.[file]));
  if (unweighed.length > 0) return true;
  const size = sizeOf([task], task.sizes ?? {});
  if (size.files > limits.files) return true;
  if (size.bytes > limits.bytes) return true;
  if (size.dirs > limits.dirs) return true;
  return false;
}
