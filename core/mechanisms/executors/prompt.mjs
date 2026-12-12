// mechanisms/executors/prompt: 提示机制的执行器。事件决定该不该说、说哪一条；入口只负责递。
// 提示分两类：现场类只描述事实与当前域，判断留给 agent；机制类解释系统怎么运转。

export const PROMPTS = [
  {
    id: "interrupt",
    kind: "scene",
    event: "user/message",
    when: ["execute", "accept"],
    text: "用户在非讨论域插话；你当前在「{zone}」。请判断这句话对当前工作的意义，自行决定下一步。",
  },
  {
    id: "review-running",
    kind: "mechanism",
    event: "review.launch",
    when: ["execute", "accept"],
    text: "审查已在独立会话中运行，结果写入账本，不会中途塞进这一轮。不要用命令挂着等；结束这一轮或继续其他工作，结论写入账本后系统会通知你。",
  },
  {
    id: "roadmap-boundary",
    kind: "mechanism",
    event: "roadmap",
    text: "整体计划「{goal}」；下一步 · {who} · {what}。先运行 {command}；计划段是容器，完成由它的期算。",
  },
  {
    id: "sign-ready",
    kind: "mechanism",
    event: "task.done",
    when: ["accept"],
    text: "下一步是签收。签收只能由当事人按下；未经他明确让你代签，不要签。",
  },
];

const ZONES = { discuss: "讨论域", execute: "执行域", accept: "验收域" };

export function zoneName(zone) {
  return ZONES[zone] ?? zone;
}

export function promptFor(id, { zone = null, ...vars } = {}) {
  const one = PROMPTS.find((prompt) => prompt.id === id);
  if (!one) return null;
  let text = one.text.replaceAll("{zone}", zoneName(zone));
  for (const [key, value] of Object.entries(vars)) text = text.replaceAll("{" + key + "}", String(value ?? ""));
  return { ...one, text };
}

export function promptsForEvent(event, { zone = null } = {}) {
  return PROMPTS.filter((one) => one.event === event && (zone === null || one.when.includes(zone)));
}

// 卡上的执行器入口：deed mechanism run prompt --input '{"id":"interrupt","zone":"execute"}'
export function decide({ input = {} } = {}) {
  return promptFor(input.id ?? "interrupt", { zone: input.zone ?? null });
}
