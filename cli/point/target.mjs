// cli/point/target.mjs：这一行指的是哪条要点——新建一条，还是改已有的那条（改要说明为什么能改）。
import { nextId } from "../session.mjs";

// 返回目标：id（新领的号或要改的那条）、挂在哪个议题、以及要不要 replace。
export function targetOf(doc0, session, update) {
  if (!update) return { id: nextId(doc0, "P"), existing: null };
  const existing = (session.points ?? []).find((one) => one.id === update) ?? null;
  return { id: update, existing };
}
