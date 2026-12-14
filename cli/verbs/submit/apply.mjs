// cli/verbs/submit/apply.mjs：记账这一笔。签收只是归档：往归档的档案里接着加活是允许的，
// 它自己就变回活跃（状态是算出来的）。记账之后要说与要核的几件事在 submit/after.mjs。
import { commandSurface, nextId, transactMany, targetSession, undoesOf } from "../../session.mjs";
import { ROOT } from "../../session.mjs";
import { planEvents } from "../../submit-body.mjs";
import { afterStamped } from "../../submit/after.mjs";
import { sayRefusals } from "../../submit/say.mjs";

export default function apply({ flags, plan, observed, earlierRun, expectsOf, checkedOf }) {
  // 记账之后核对发现的对不上的交付：对上了才安静，对不上要以非零退出码结束——
  // 只印一行的话，读的人照样往下走，那条记录就永远是"看着成立"。
  const brokenAfter = [];
  const said = [];
  const { doc, evs } = transactMany(
    flags,
    (doc0) => {
      const one = targetSession(doc0, flags);
      const outcome = planEvents({
        plan,
        session: one,
        project: doc0.project ?? null,
        firstNumber: Number(nextId(doc0, "T").slice(1)),
        surface: commandSurface(),
        undoOf: undoesOf,
        observed,
        earlierRun,
        expectsOf,
        checkedOf,
      });
      if (outcome.refusals.length > 0) sayRefusals(outcome.refusals);
      said.push(...(outcome.said ?? []));
      return outcome.events;
    },
    (stamped) => {
      brokenAfter.push(...afterStamped({ root: ROOT, stamped, earlierRun }));
    },
    // 只有「有话说」的空批才放过：清单落后于账本时，账本不写、话要说得出来。
    { allowEmpty: () => said.length > 0 },
  );
  return { doc, evs, said, brokenAfter };
}
