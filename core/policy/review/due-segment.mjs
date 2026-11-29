// policy/review/due-segment: 段审该不该开始——能不能出清单只问 sheet-now 一处。
import { openSegment } from "../segment.mjs";
import { handOf } from "./hand.mjs";
import { sheetNow } from "./sheet-now.mjs";
import { dueSheet } from "./due-sheet.mjs";

export const dueSegment = (session, config) => {
  const segment = openSegment(session);
  if (!segment) return null;
  if (!sheetNow(config, session, segment).ok) return null;
  return dueSheet(session, segment, handOf(segment.id));
};
