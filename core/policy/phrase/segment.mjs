// policy/phrase/segment: 段上那几句人话——签收、交付、补文件、在审。
//
// 拒绝也有话：同一条规矩在两处判（写侧的门、提交时的重交），说的是同一句话——
// 所以它只写在这里一次。
export const signClear = (seat) => ({
  who: "user",
  what: "签收",
  text: `${seat.session.id} 的各段都已关闭，每条都有结果。由人打开面板，在验收屏按下「签收这一期」`,
  command: `deed panel`,
});


export const signBlocked = (seat) => ({
  who: "user",
  what: "签收",
  text: seat.blockers.join("；"),
  command: `deed panel`,
});


// 一期已经结束（签收或搁下）：下一步不是再签一次，而是决定下一期做什么。
export const periodClosed = (seat) => {
  const phase = seat.roadmap?.active ?? null;
  return {
    who: "user",
    what: "开新一期",
    text: `${seat.session.id} 已${seat.session.closeKind === "signed" ? (seat.session.sign?.forced ? "强制签收" : "签收") : "搁下"}，账本不再往里记新的工作。` +
      (phase
        ? `整体计划 · 计划段 ${phase} 还在进行：开下一期继续它`
        : "要接着做，开一期新的并写下目标"),
    command: phase ? "deed open --phase " + phase + ' --goal "下一期要做成什么"' : 'deed open --goal "下一期要做成什么"',
  };
};


export const deliver = (seat) => ({
  who: "agent",
  what: "交付",
  // 命令是主入口（第 60 版）：交付一条最短的一条命令就是 task done；清单那条路也成立，但要多改两行文件。
  text:
    `${seat.task.id} · ${seat.task.title}（标准：${seat.task.criteria}）。` +
    (seat.task.status === "deferred"
      ? `这一条延后过，可它还没有结果——这一次做掉：deed task done ${seat.task.id} --claim "跑了什么、结果几比几"；确定不做：deed task drop ${seat.task.id} --why "为什么"`
      : `做完了敲 deed task done ${seat.task.id} --claim "跑了什么、结果几比几"；改清单再 submit 也行，两条路落的是同一批事件`),
  command: `deed task done ${seat.task.id} --claim "跑了什么、结果几比几"`,
});

// 已经有人领走的条目：主 agent 不抢，等那个 worker 交；worker 自己从任务包里拿到交付命令。
// 这一步该 worker 动：给他的就是他那条命令，而不是"回去看状态"。
// 一个段落里只有一处「下一步」，它说的必须是最该发生的那件事。
export const claimed = (seat) => ({
  who: "worker",
  what: "交付",
  text: `${seat.task.id} · ${seat.task.title} 由 ${seat.task.claim.worker} 领走（范围：${seat.task.claim.paths.join("、")}）：他交这一条，交付不了就释放回桌面`,
  command: `deed deliver ${seat.task.id} --worker ${seat.task.claim.worker} --claim "跑了什么、结果几比几"`,
});


export const pinFiles = (seat) => ({
  who: "agent",
  what: "记下文件",
  text: `${seat.bare.map((one) => one.id).join("、")} 的交付没有指向任何文件。为每条记下一个文件，或写一条可当场执行的「期望：」`,
  command: `deed submit`,
});

