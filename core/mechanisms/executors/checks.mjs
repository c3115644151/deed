// mechanisms/executors/checks：体检机制的执行器。
//
// 它读事实（账本重放的结果 + 盘上的目录快照），不产生事实；给出状态与诊断，不产生行动。
// 这张表同时是「机制登记处」：一条检查一个文件（core/checks/<名字>.mjs），顺序由这张表说，
// 别处不另排一遍。没登记在这里的机制不算系统的一部分。
//
// 判定的三种结论：pass 通过 / fail 未通过（缺什么写在 detail 里，fix 是给人跑的那一步）/
// na 不适用（这个工作区没声明成项目时，项目级的检查都不适用）。不适用不算未结项。
import { check as workspace } from "../../checks/workspace.mjs";
import { check as shape } from "../../checks/shape.mjs";
import { check as background } from "../../checks/background.mjs";
import { check as system_layers } from "../../checks/system-layers.mjs";
import { check as file_size } from "../../checks/file-size.mjs";
import { check as registry } from "../../checks/registry.mjs";
import { check as free_names } from "../../checks/free-names.mjs";
import { check as duplicates } from "../../checks/duplicates.mjs";
import { check as state_owners } from "../../checks/state-owners.mjs";
import { check as trash } from "../../checks/trash.mjs";
import { check as ignored } from "../../checks/ignored.mjs";
import { check as tree } from "../../checks/tree.mjs";
import { check as areas } from "../../checks/areas.mjs";
import { LAYERS } from "../../checks/catalog.mjs";

export { PARADIGM } from "../../checks/shared.mjs";

// 一条检查只有在「它能完全接管一件事」时才默认开：项目自己的 lint、CI、目录约定都由项目自己的
// 工具管，deed 抄一份就是第二份事实。下面这一组接管得了：账本读不读得动、被忽略的路径有没有留在
// 版本库里、同一条逻辑有没有被抄成两份——三条对任何工作区都成立，标准全在账本与盘上，不靠声明。
// 其余九条（范式、背景、依赖方向、分支数、事件处理处、漏名、状态写者、临时件、地图）现在只能
// 对 deed 自己成立，或者靠项目先声明一层它自己的规矩：它们停用，代码留着，deed check --all 才跑。
// areas 也接管得了：它只读「声明过哪些区」与盘上的路径，不猜任何目录该归谁。
export const STANDS = new Set(["workspace", "ignored", "duplicates", "areas"]);

export const standsOf = (check) => STANDS.has(check.id);

// 顺序是体检表从上到下的顺序：先问「读得动吗」，再问「像不像个项目」，最后问这套源码自己的结构。
export const CHECKS = [
  workspace,
  shape,
  background,
  system_layers,
  file_size,
  registry,
  free_names,
  duplicates,
  state_owners,
  trash,
  ignored,
  areas,
  tree,
];

const projectOf = (doc) => doc?.project ?? null;

// 状态是算出来的，不是记下来的：没声明就没有状态可言；声明了才谈通过率。
// 两套判定范围：checkAll 读全部（测试与 deed check --all 用它），checkStands 只读「接管得了」的那几条
// （命令默认用它）。默认值放在命名上，不放在一个布尔开关上——不然哪天有人忘了传，体检会悄悄回到 12 条。
const run = (doc, tree, ledger, keep) => {
  const project = projectOf(doc);
  const facts = { doc, project, tree, ledger };
  return CHECKS.filter(keep).map((check) => ({ id: check.id, title: check.title, capability: check.capability, fix: check.fix, ...check.judge(facts) }));
};

export function checkAll(doc, tree = null, ledger = { ok: true }) {
  return run(doc, tree, ledger, () => true);
}

export function checkStands(doc, tree = null, ledger = { ok: true }) {
  return run(doc, tree, ledger, standsOf);
}

// 项目诊断：所有不属于 deed 自检的检查项。
// 这是 deed check / state / govern 的默认范围；STANDS 只留给旧调用与 --all 的对照。
export function checkProject(doc, tree = null, ledger = { ok: true }) {
  return run(doc, tree, ledger, (check) => LAYERS[check.id]?.layer !== "self");
}

// 停用了哪几条：说的是名字，不是「还有一些没跑」，读的人才知道现在这套体检管到哪儿。
export const offNow = () => CHECKS.filter((check) => !standsOf(check)).map((check) => check.title);

export function projectState(doc, tree = null, ledger = { ok: true }, { stands = true, scope = null } = {}) {
  const project = projectOf(doc);
  const list = scope === "project" ? checkProject(doc, tree, ledger) : stands ? checkStands(doc, tree, ledger) : checkAll(doc, tree, ledger);
  if (!project) return { declared: false, shape: null, passed: 0, total: list.length, missing: [], checks: list };
  const ok = list.filter((one) => one.verdict === "pass" || one.verdict === "na");
  return {
    declared: true,
    shape: project.shape,
    passed: ok.length,
    total: list.length,
    missing: list.filter((one) => one.verdict === "fail").map((one) => one.title),
    checks: list,
  };
}

// 卡上的执行器入口：deed mechanism run checks [--input '{"all":true}']
export function decide({ doc, input = {} }) {
  const tree = input.tree ?? null;
  const ledger = input.ledger ?? { ok: true };
  return input.all ? checkAll(doc, tree, ledger) : projectState(doc, tree, ledger, { stands: input.stands ?? true });
}
