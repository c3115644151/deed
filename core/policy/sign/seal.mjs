// policy/sign/seal: 免审段要人封一次，理由写在账本里；但它不能顶替审查结论：要审的段封不了。
import { awaitingVerdict } from "../../facts/review.mjs";
import { openSegment } from "../segment.mjs";
import { countIn } from "../task.mjs";
import { needsReview, reviewable } from "../review/gate.mjs";
import { lastBrief } from "../review/brief.mjs";


export function sealBlockers(config, session, segment = openSegment(session)) {
  if (!session) return ["现在没有在推进的会话"];
  if (!segment) return ["现在没有待封的段"];
  const blockers = [];
  if (segment.closedAt !== null) blockers.push(`段 ${segment.id} 已经封存`);
  const count = countIn(session, segment);
  if (count.todo > 0)
    blockers.push(`还有 ${count.todo} 条没交付（${session.tasks.filter((one) => one.segment === segment.id && one.status === "todo").map((one) => one.id).join("、")}）`);
  const live = session.reviews.filter((one) => one.segment === segment.id && one.voidedAt === null);
  if (live.length > 0)
    blockers.push("这一段已经有审查结论：结局由那份结论定（要改就开新一期）");
  // 手上还挂着一份没人回答的清单：封存会让它成为一件没人结的账（而且它本来也不该在
  // 这段的字节已经不用审之后还存在）。先撤回那一份，再封。
  const handed = awaitingVerdict(session, segment) ? lastBrief(session, segment.id) : null;
  if (handed)
    blockers.push(
      `这一段还有一份交出去、没人回答的清单（${handed.brief}）：先撤回它（deed review --segment ${segment.id} --withdraw --why "…"）再封存`,
    );
  // 要审，而且此刻确实有可判的东西：一条交付都没有的段，结局是"没有可审的"，封就封。
  if (needsReview(config, session, segment) && reviewable(session, segment))
    blockers.push(`这一段按审查设置要审：结局得由审查者的结论落（deed review --segment ${segment.id}）`);
  return blockers;
}
