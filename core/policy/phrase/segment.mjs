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
export const periodClosed = (seat) => ({
  who: "user",
  what: "开新一期",
  text: `${seat.session.id} 已${seat.session.closeKind === "signed" ? (seat.session.sign?.forced ? "强制签收" : "签收") : "搁下"}，账本不再往里记新的工作。要接着做，开一期新的并写下目标`,
  command: 'deed open --goal "下一期要做成什么"',
});


export const deliver = (seat) => ({
  who: "agent",
  what: "交付",
  text: `${seat.task.id} · ${seat.task.title}（标准：${seat.task.criteria}）。在清单里勾上这一条，写一行「交付：」，然后运行 deed submit`,
  command: `deed submit`,
});


export const pinFiles = (seat) => ({
  who: "agent",
  what: "记下文件",
  text: `${seat.bare.map((one) => one.id).join("、")} 的交付没有指向任何文件。为每条记下一个文件，或写一条可当场执行的「期望：」`,
  command: `deed submit`,
});

