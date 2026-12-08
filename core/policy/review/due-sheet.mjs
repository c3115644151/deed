// policy/review/due-sheet: 这一段的清单发不发——已发出的那份还算数就写结论，否则另出一份。
import { freshBrief } from "./brief.mjs";


export const dueSheet = (session, segment, hand) => {
  // 这是这一段的第几份清单。已发出的那份就是他要读的那一份：说"第几份"时数的是它，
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
      answer: handed.answer ?? null,
      nth,
      // 这一份清单要判的条目：账本上记着（brief.tasks）。宿主问这一句就不用去解清单的
      // Markdown，也不必猜「### T…」这种排版——排版会改，账本不会。
      redo: handed.tasks ?? [],
    };
  return { kind: "segment", segment: segment.id, needs: "brief", hand, nth, redo: [] };
};
