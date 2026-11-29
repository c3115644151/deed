// policy/review/due-sheet: 这一段的清单发不发——手上那份还算数就落结论，否则另出一份。
import { tasksIn } from "../task.mjs";
import { lastSegmentChange } from "../segment.mjs";
import { freshBrief } from "./brief.mjs";
import { reviewOf } from "./verdict.mjs";


export const dueSheet = (session, segment, hand) => {
  // 还有没交的条目：清单上写的东西还没成形，出了也是旧的。
  if (tasksIn(session, segment).some((one) => one.status === "todo")) return null;
  // 这是这一段的第几份清单。手上那份就是他要读的那一份：说"第几份"时数的是它，
  // 不是"再来一份会变成第几份"——清单已经出了，多算一份会让第一次复审被说成第二次。
  const sheets = (session.briefs ?? []).filter((one) => one.scope === "segment" && one.segment === segment.id);
  const handed = freshBrief(session, segment);
  const nth = handed ? sheets.findIndex((one) => one.brief === handed.brief) + 1 : sheets.length + 1;
  if (handed)
    return {
      kind: "segment",
      segment: segment.id,
      needs: "verdict",
      hand,
      brief: handed.brief,
      guide: handed.guide ?? null,
      nth,
      // 这一份清单要判的条目：账本上记着（brief.tasks）。宿主问这一句就不用去解清单的
      // Markdown，也不必猜「### T…」这种排版——排版会改，账本不会。
      redo: handed.tasks ?? [],
    };
  // 出清单要有理由：**自上一份结论以来，这一段真的变过**。
  // 少了这一条，一次不合格之后会立刻再出一份清单——判的是同一批字节、同一个问题，
  // 于是"判 → 不合格 → 再判"自己转起来：审查者一个接一个起，作者被一次次叫醒，
  // 而中间没有任何人改过东西。回不合格之后该动手的是作者，不是审查者。
  const judged = reviewOf(session, segment);
  if (judged) {
    const moved = lastSegmentChange(session, segment);
    if (moved === null || moved <= judged.at) return null;
  }
  return { kind: "segment", segment: segment.id, needs: "brief", hand, nth, redo: [] };
};
