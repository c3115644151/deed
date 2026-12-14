// cli/verbs/submit/claiming.mjs：这一次真交的那几条，拿今天跑出来的数当场核一遍。
// 只核「这一批真交的」：清单里早就交过的条目还带着当时的数，拿今天的条数去核它们，
// 等于每交一条就把整份清单判错一次。
import { fail, load } from "../../session.mjs";
import { numbersRefusal } from "../../submit-body.mjs";
import { runExpectations, runFileChecks } from "../../submit/run.mjs";

export default function claiming({ plan, observed }) {
  const { doc: peek } = load();
  const still = new Set(
    peek.sessions.flatMap((one) => one.tasks)
      .filter((task) => task.status !== "done" && task.status !== "accepted")
      .map((task) => task.id),
  );
  // 标准是账本里的那一条，不是草稿上的一行：手改清单时把 标准： 删掉很常见，
  // 从前核文件用的是草稿那条（空的），于是「指着文件里那句话」的标准被静默跳过——
  // 交付照样记成「只是说法」，'核过' 一个字都没留下。
  const criteriaOf = new Map(peek.sessions.flatMap((one) => one.tasks).map((task) => [task.id, task.criteria ?? ""]));
  const expectsOf = new Map();
  const checkedOf = new Map();
  const claiming = plan.items.filter((item) => item.box === "x" && item.id && item.claim && still.has(item.id));
  for (const item of claiming) {
    const bad = numbersRefusal(item, observed);
    if (bad) fail(bad);
    expectsOf.set(item.id, runExpectations(item));
    // 标准里指着文件的那些（看：<路径> 里写着「…」）：记账前当场核一遍，不成立就不记。
    checkedOf.set(item.id, runFileChecks({ id: item.id, criteria: criteriaOf.get(item.id) ?? "" }));
  }
  return { expectsOf, checkedOf };
}
