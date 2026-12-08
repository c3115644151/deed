// policy/review/stands: 这句结论能不能拿来给这一段写结论。
// 它只问「它那份清单上的条目都判过了没有」——清单是一份固定的卷子：
// 清单之外新加的条目不在这次判定里，不该把已经落下的结论顶掉。
// 也不问「之后文件动过没有」：文件一直在变，每个任务都会被下一个任务的改动弄旧，
// 拿这个当标准只会把做对的事追溯判死。
import { tasksIn } from "../task.mjs";
import { settledSince } from "./settled-result.mjs";
import { reviewOf } from "./verdict.mjs";


export const verdictStands = (session, segment) => {
  if (!segment || segment.verdict !== "pass") return false;
  const review = reviewOf(session, segment);
  if (!review) return false;
  // 跳过不是 pass：最新那一份结论不是通过时，段头上旧的 pass 不再代表现状。
  if (review.verdict !== "pass") return false;
  // 还有没交付的条目：这一段还没做完，结论不该落（pass 说的是"这一段做成这样就够了"）。
  if (tasksIn(session, segment).some((one) => one.status === "todo")) return false;
  // 这份结论回答的是哪份清单：清单记了它要判哪几条（含义第 36 版起）；没记的老清单当整段。
  const handed = review.brief
    ? session.briefs.find((one) => one.brief === review.brief && one.segment === segment.id)
    : null;
  const listed = Array.isArray(handed?.tasks) ? new Set(handed.tasks) : null;
  const delivered = tasksIn(session, segment).filter(
    (one) => (one.status === "done" || one.status === "accepted") && (listed === null || listed.has(one.id)),
  );
  // 老账本里的结论没有逐条判定：那时"判过"就是整段，能落就能判。
  if (!Array.isArray(review.results) || review.results.length === 0) return true;
  return delivered.every((one) => {
    // 沿用的判定也算：清单只展开要重判的那几条，判过又没动过的不在 results 里。
    const verdict = review.results.find((r) => r.id === one.id) ?? settledSince(session, one);
    return Boolean(verdict);
  });
};
