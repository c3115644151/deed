// replay/verdict/apply: 一份结论落下之后，这一段与被点名的条目变成什么样。
// 「这份结论读不读得动」在 review.log 那里判；这里只管改状态。
import { MEANING } from "../../events/shape.mjs";
import { taskOf, rederive } from "../../facts/task.mjs";

export function applyVerdict({ session, ev, segment, scope, meaning, id, rework, sessionRework }) {
        // Keep the pair traceable: which handed-out document this verdict answers.
        const handed = session.briefs.find((one) => one.brief === ev.brief && one.scope === scope);
        if (handed) handed.answeredBy = id;
        // 整体审要在段头上留下"谁、什么时候、什么结论"；签收核对没有段头，它落在整期。
        if (segment) {
          segment.reviewAt = ev.at;
          segment.reviewBy = ev.by;
          segment.reviewVerdict = ev.verdict;
        }
        // 含义第 23 版起，审查通过不是结局：它把这一段交回给用户判决，段还在手上。
        // 第 22 版及以前的行按当时的样子读——那时审查者的放行就是这一段关闭的时刻，
        // 拿今天的规矩重放旧账本，等于把已经发生过的事判成没发生。
        if (ev.verdict === "pass" && meaning >= MEANING.judgement) {
          if (segment) {
            segment.verdict = "pass";
            segment.reviewedAt = ev.at;
            segment.reviewedBy = ev.by;
          }
        } else if (segment && meaning >= MEANING.judgement) {
          // 不合格把这一段交回执行：它不再"等你判决"。少了这一步，先判 pass 再判 fail，
          // 段头上会一直挂着 pass——冻结、判决按钮、签收差三处全说错话。
          if (segment) {
            segment.verdict = null;
            segment.reviewedAt = null;
            segment.reviewedBy = null;
          }
        } else if (ev.verdict === "pass" && meaning >= 3) {
          const shut = segment ? [segment] : session.segments.filter((one) => one.closedAt === null);
          for (const one of shut) {
            for (const task of session.tasks)
              if (task.segment === one.id && task.status === "done") task.status = "accepted";
            one.verdict = "pass";
            one.judgedAt = ev.at;
            one.closedAt = ev.at;
            if (!segment) {
              one.reviewAt = ev.at;
              one.reviewBy = ev.by;
              one.reviewVerdict = "pass";
            }
          }
        }
        // 不合格不关闭这一段：被点名的条目回到未做，其余保持交付；接到活的人读结论，
        // 不必再回来问"到底哪几条要重做"。
        if (ev.verdict === "fail" && !segment && sessionRework) {
          // 签收核对退回的是段：整段重开，段里的条目保持交付——重新看的是这一段的
          // 结论，不是让每个人再交一遍。段内哪一条不行，由那一段的审查者点名。
          for (const named of rework) {
            const home = session.segments.find((one) => one.id === named);
            // 这一段原先的结论回答的是它自己那份清单；签收核对说这一期不对，
            // 那条结论就不再是在案的：留史（voidedAt），段回到没人判过的样子。
            for (const older of session.reviews)
              if (older.scope === "segment" && older.segment === home.id && older.voidedAt === null) {
                older.voidedAt = ev.at;
                older.voidedBy = ev.by;
                older.supersededBy = id;
              }
            for (const other of session.tasks)
              if (other.segment === home.id && other.status === "accepted") other.status = "done";
            home.verdict = null;
            home.judgedAt = null;
            home.closedAt = null;
            home.reviewAt = ev.at;
            home.reviewBy = ev.by;
            home.reviewVerdict = "fail";
            home.sealedByReview = null;
            home.touchedAt = ev.at;
          }
        }
        if (ev.verdict === "fail" && (segment || !sessionRework)) {
          for (const taskId of rework) {
            const task = taskOf(session, taskId);
            const home = session.segments.find((one) => one.id === task.segment);
            // 签收核对可以点回已经封存的段：那一段得跟着打开，否则被点名的条目
            // 连重新交付都做不了（已封存的段不收新交付）。
            if (home && home.closedAt !== null) {
              for (const other of session.tasks)
                if (other.segment === home.id && other.status === "accepted") other.status = "done";
              home.verdict = null;
              home.judgedAt = null;
              home.closedAt = null;
              home.reviewAt = ev.at;
              home.reviewBy = ev.by;
              home.reviewVerdict = "fail";
              home.sealedByReview = null;
            }
            task.status = "todo";
            task.evidence = [];
            task.deferredWhy = null;
            task.touchedAt = ev.at;
            // 退回的交付连同它碰过的路径一起退：审查设置判的是这一段现在的字节，
            // 不是那条没人认账的旧交付留下的痕迹。
            rederive(task);
          }
        }
}
