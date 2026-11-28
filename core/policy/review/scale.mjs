// policy/review/scale: 一条改动有多大——几个文件、多少字节、跨了几个顶层目录。
// 这里只数事实，不判要不要审：判在 gate。
import { clean } from "../../facts/paths.mjs";

// 规模的三条审查设置是内核给的默认值，不由工作区声明：改名换目录的项目照样数得清
// 这次改了几个文件、多少字节、跨了几个顶层目录。工作区若要在自己这一份里改，
// 写 review.size（{ files, bytes, dirs }），审查设置仍要经 config.change 进账本。
const SIZE_DEFAULTS = { files: 5, bytes: 20000, dirs: 2 };

const topDir = (file) => {
  const one = clean(file);
  return one.includes("/") ? one.slice(0, one.indexOf("/")) : one;
};

// 一条路径在交付那一刻有多重。称不出来的（老账本里没称、或者已经删掉的）在求和时按 0 算，
// 但那不是放行：`needsReview` 会先把"说不清多大"的挑出来按要审算，0 只用来把几个顶层目录
// 与文件数数下去，不然一句"不知道"会让整个加法没有结果。
const task_size = (sizes, file) => {
  const value = sizes?.[file];
  return Number.isFinite(value) ? value : 0;
};

// 工作区没写 review.size 时按内核默认值，写了就整份换掉。
export const limitsOf = (config) => ({ ...SIZE_DEFAULTS, ...(config?.review?.size ?? {}) });

export function sizeOf(tasks, sizes = {}) {
  const files = [...new Set(tasks.flatMap((task) => [...(task.files ?? []), ...(task.changed ?? [])]))];
  const bytes = files.reduce((sum, file) => sum + (task_size(sizes, file) ?? 0), 0);
  const unknown = files.filter((file) => !Number.isFinite(sizes?.[file])).length;
  const dirs = new Set(files.map(topDir));
  return { files: files.length, bytes, unknown, dirs: dirs.size, list: files };
}
