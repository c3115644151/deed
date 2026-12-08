// replay/verdict/check: 一份结论读不读得动——卷子上还有没有没交的、记录在账本上的是不是还阻塞、
// 点名的条目在不在这一段、逐条判定齐不齐。这里不写账：判不过就 noway，重放时那一条落不下来。
import { MEANING } from "../../events/shape.mjs";
import { noway } from "../../facts/errors.mjs";
import { segmentById } from "../../facts/segment.mjs";
import { taskOf } from "../../facts/task.mjs";
import { checkResults } from "./results.mjs";
import { undelivered } from "../../policy/review/shape.mjs";

export function checkVerdict(session, ev, meaning) {
        // 它看的是这一期全部条目；它通过时所有还没封的段一起封。
        const scope = ev.scope === "session" ? "session" : "segment";
        const segment = scope === "session" ? null : segmentById(session, ev.segment);
        const subject = segment ? `段 ${segment.id}` : `这一期 ${session.id}`;
        const inScope = segment ? session.tasks.filter((one) => one.segment === segment.id) : session.tasks;
        // 结论回答的是它那份清单："卷子上列出的条目都交完了"就够。
        // 清单记了它要判哪几条（含义第 36 版起）；没记的老清单照旧当整段。
        // 卷子外新加的条目不在这一问里：以前它们会把结论直接挡死，于是作者每加一条就得换一份
        // 清单，审查者已发出的那份永远判不完。
        const sheet = (() => {
          const handed = ev.brief ? session.briefs.find((one) => one.brief === ev.brief && one.segment === (segment ? segment.id : null)) : null;
          const listed = handed?.tasks;
          return Array.isArray(listed) && segment ? new Set(listed) : null;
        })();
        const door = undelivered({ subject, inScope, sheet });
        if (!door.ok) noway(door.why, door.code);
        // 两种对象各有一份"记录在账本上结论"：整体审的互斥只看本段，签收核对的只看整期。
        const live = session.reviews.filter(
          (one) => one.voidedAt === null && (segment ? one.scope === "segment" && one.segment === segment.id : one.scope === "session"),
        );
        const latest = live[live.length - 1] ?? null;
        // A fail is a decision about this delivery. It is not a draft that a
        // later pass may quietly overwrite: the work it named has to be
        // delivered again first.
        // 判没判过看的是**记录在账本上那条**记录说了什么，不看任何一条记录带的版本号：
        // 账本只追加，谁写的、哪一版写的，都不该让一条落过的结论变得可以被覆盖。
        // 旧账本里的 fail 没点名任何条目，也就没有可结清的东西——那种结论只能由人推翻。
        if (latest && latest.verdict === "fail" && ev.verdict === "pass") {
          const named = latest.rework ?? [];
          // 签收核对的结论点的是段：那一段还开着（或还没重新判过）就是没结清。
          const stuck = latest.scope === "session" && (latest.v ?? 1) >= 9
            ? named.filter((id) => session.segments.some((one) => one.id === id && one.closedAt === null))
            : named
                .map((id) => taskOf(session, id))
                // 放弃也是一条落过的决定（它自己带着原因）：被点名的活改主意不做了，
                // 就没有交付等着结清。剩下的判断交给下一次审查者——他要看得见这条被放弃了，
                // 写结论时 review 会把它们逐个印出来。
                .filter((task) => task.status !== "done" && task.status !== "accepted" && task.status !== "dropped")
                .map((task) => task.id);
          if (named.length === 0)
            noway(
              `${subject} 记录在账本上的结论是不合格（${latest.by}）：它没点名要重做的条目，没有可结清的东西——没有可结清的东西：这一期不能再往下走`,
            );
          if (stuck.length > 0)
            noway(
              `${subject} 记录在账本上的不合格（${latest.by}）还没结清：${stuck.join("、")} 得先重新交付，交付不了就放弃并写理由`,
            );
        }
        // 按条落下：判了几条、每条的判定与它判的那几份字节。缺了哪条 pass 就不成立。
        const results = (ev.results ?? []).map((one) => ({
          id: one.id,
          verdict: one.verdict,
          note: one.note ?? null,
          files: (one.files ?? []).map((file) => ({ path: file.path })),
        }));
        // 第 52 版起，要退回的那几条由 unmet 推出来，不另写 rework；更早的行照读 ev.rework。
        const rework =
          meaning >= MEANING.skipVerdict && ev.verdict === "fail"
            ? results.filter((one) => one.verdict === "unmet").map((one) => one.id)
            : ev.rework ?? [];
        // 点名要重做的条目：记录写入账本之前先确认它们都在这一段里，否则一条
        // 打回会写到别的段的条目上，而账本只说"已打回"。
        if (ev.verdict === "fail" && meaning >= 3 && rework.length === 0)
          noway(`${subject} 判不合格要有没达成的条目：没有一条 unmet，就没有可退回的活`);
        const sessionRework = meaning >= MEANING.segmentRework;
        for (const id of rework) {
          // 整体审点的是段里的条目；签收核对点的是段本身——它看的就是各段的结论，
          // 所以它能退回的也只有"这一段要重做"，段里哪一条不行由那一段自己判。
          // 第 9 版之前签收核对点的是条目：那种行按当时的写法读，不拿今天的口径重判历史。
          if (!segment && !sessionRework) continue;
          if (segment) {
            const task = taskOf(session, id);
            if (task.segment !== segment.id)
              noway(`条目 ${task.id} 不在段 ${segment.id} 里（它在 ${task.segment}），打回不能跨段`);
          } else if (!session.segments.some((one) => one.id === id)) {
            noway(`签收核对点名的是段（${id} 不是段）：段里的条目由那一段的审查者点名`);
          }
        }
  checkResults({ session, ev, segment, meaning, inScope, sheet, results, rework: meaning >= MEANING.skipVerdict ? null : rework });
  const id = `R${session.reviews.length + 1}`;
  return { segment, scope, sheet, live, meaning, rework, sessionRework, results, id };
}
