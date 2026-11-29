// adapters/dsh/spawn：起一个审查者。三个构建的 API 名字不一样，这里按能力挑，挑不到就换下一个。
//
// 标签用与段绑定的那个名字（不是笼统的 "deed review"）：重启之后靠它从子代理目录里
// 把同一个审查者找回来，找不到才会另起一个。
export const spawnChild = async (subagents, agent, prompt, signal, key) => {
  if (typeof subagents.startContinuable === "function") {
    const started = await subagents.startContinuable({
      provider: "spawn",
      // 标签就是这个名字：热重载把内存清空之后，靠它从子代理目录里找回同一个审查者。
      label: key,
      request: { parent: agent, prompt },
      signal,
    });
    // result 一起带回去：它落定的那一刻就是"这个审查者已经收工"，
    // 之后这一段再来一份清单不能再发给他。
    return { childId: started.childId, api: "startContinuable", result: started.result };
  }
  // 本机装的是 startActivation：它要 delivery:"caller" 才把结果交给调用方，
  // 而 dsh-subagent 的 notifySettlement 在 delivery === "caller" 时直接返回——
  // 完成通知根本不会发给父会话（实测：审查者落了结论，主会话什么都没收到）。
  // 所以"叫作者回来"这件事不能靠子代理的完成提示，只能靠账本（见 verdicts.mjs）。
  if (typeof subagents.startActivation === "function") {
    const started = await subagents.startActivation({
      provider: "spawn",
      // 标签用与段绑定的那个名字（不是笼统的 "deed review"）：重启之后靠它从
      // 子代理目录里把同一个审查者找回来，找不到才会另起一个。
      label: key,
      prompt,
      parent: agent,
      signal,
      delivery: "caller",
    });
    return { childId: started.childId, api: "startActivation", result: started.result };
  }
  const run = await subagents.start("spawn", { label: key, prompt, parent: agent, signal });
  return { childId: run?.childId ?? run?.id, api: "start", result: run?.result };
};
