// board/routes/state：GET /state —— 这一屏的机器可读版（页面画的东西，同一套判断）。
import { currentSession, nameOf, phaseOf, pressure, reading, statusOf } from "../../core/mechanisms/executors/session.mjs";
import { countIn } from "../../core/policy/task.mjs";
import { openSegment } from "../../core/policy/segment.mjs";
import { nextAction } from "../../core/policy/step.mjs";
import { signBlockers } from "../../core/policy/sign/blockers.mjs";
import { activePhase, phasesOf } from "../../core/facts/roadmap.mjs";
import { brokenText, snapshot } from "./shared.mjs";

export const stateRoute = ({ req, res, url, root }) => {
  if (url.pathname !== "/state") return false;
  let taken;
  try {
    taken = snapshot(root);
  } catch (error) {
    res.writeHead(500, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    res.end(req.method === "HEAD" ? "" : JSON.stringify({ broken: brokenText(error) }, null, 2));
    return true;
  }
  const { doc, events, config } = taken;
  const session = currentSession(doc);
  const segment = openSegment(session);
  const body = {
    reading: reading(doc),
    phase: session ? phaseOf(session) : "idle",
    status: session ? statusOf(session) : "idle",
    roadmap: doc.roadmap
      ? {
          goal: doc.roadmap.goal?.text ?? null,
          active: activePhase(doc.roadmap)?.id ?? null,
          phases: phasesOf(doc.roadmap).map((one) => ({ id: one.id, title: one.title, status: one.status })),
        }
      : null,
    archives: doc.sessions.map((one) => ({ id: one.id, name: nameOf(one), status: statusOf(one), phase: phaseOf(one) })),
    next: nextAction(doc, config),
    session: session
      ? {
          id: session.id,
          name: nameOf(session),
          opened: session.openedAt,
          turns: session.turns.length,
          segment: segment ? { id: segment.id, ...countIn(session, segment) } : null,
          sign: signBlockers(doc, session, config),
          pressure: pressure(session),
        }
      : null,
    events: events.length,
    turns: doc.sessions.reduce((sum, one) => sum + one.turns.length, 0),
  };
  res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(req.method === "HEAD" ? "" : JSON.stringify(body, null, 2));
  return true;
};
