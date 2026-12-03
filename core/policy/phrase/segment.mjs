// policy/phrase/segment: 段上那几句人话——签收、交付、补文件、在审。
//
// 拒绝也有话：同一条规矩在两处判（写侧的门、提交时的重交），说的是同一句话——
// 所以它只写在这里一次。
// 在审：清单在审查者手上，谁也不许换掉他正在读的字节。写侧的门与重交那条路都念这一句。

// 清单发出去了、还没人回答：改之前先把清单撤回，否则换掉的是审查者手上的字节。
export const underReview = (segment) =>
  segment + " 的清单已经发出去、还没人回答：这一段在审，不能交付（要改先把清单撤回：deed review --segment " + segment + ' --withdraw --why "…"）';

// 在审的时候撤回一条交付：换掉的正是审查者手上那两份文件，所以只能等结论或先撤回清单。
export const underReviewKeep = (segment) => segment + " 在审：撤回交付会换掉审查者手上那两份文件，等结论或先撤回清单";

export const signClear = (seat) => ({
  who: "user",
  what: "签收",
  text: `${seat.session.id} 的各段都关了、每条都有着落：问你一句，答了把原话记下；也可以自己去面板上按`,
  command: `deed sign --said "人说的那句话"`,
});


export const signBlocked = (seat) => ({
  who: "user",
  what: "签收",
  text: seat.blockers.join("；"),
  command: `deed sign --said "人说的那句话"`,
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

