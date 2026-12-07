// policy/phrase/segment: 段上那几句人话——签收、交付、补文件、在审。
//
// 拒绝也有话：同一条规矩在两处判（写侧的门、提交时的重交），说的是同一句话——
// 所以它只写在这里一次。
export const signClear = (seat) => ({
  who: "user",
  what: "签收",
  text: `${seat.session.id} 的各段都关了、每条都有着落：由人打开面板，在验收屏按下「签收这一期」`,
  command: `deed panel`,
});


export const signBlocked = (seat) => ({
  who: "user",
  what: "签收",
  text: seat.blockers.join("；"),
  command: `deed panel`,
});


export const deliver = (seat) => ({
  who: "agent",
  what: "交付",
  text: `${seat.task.id} · ${seat.task.title}（标准：${seat.task.criteria}）在清单里勾上它，写一行 交付：`,
  command: `deed submit`,
});


export const pinFiles = (seat) => ({
  who: "agent",
  what: "记下文件",
  text: `${seat.bare.map((one) => one.id).join("、")} 的交付什么也没指着：要么记下一个文件，要么写一条当场能跑出来的 期望：`,
  command: `deed submit`,
});

