// cli/verbs/mechanism/shared.mjs：机制那七个动作共用的一小截——先认卡，再把一条 mechanism.change 记进账本。
import { mechanismById } from "../../../core/mechanisms/registry.mjs";
import { fail, transactMany } from "../../session.mjs";

// 每件事都先认卡：没有这条机制，后面的问题都不用问。
export const cardOf = (id) => {
  const one = mechanismById(id);
  if (!one) fail("没有这条机制：" + id);
  return one;
};

// 装、卸、迁、启、停落的都是同一种事件：一条 mechanism.change。
export const write = (flags, event) => transactMany(flags, () => [event]);
