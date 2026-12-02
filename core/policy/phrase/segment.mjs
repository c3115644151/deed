// policy/phrase/segment: 段上那几句人话——判决、签收、交付、补文件、免审封存。
//
// 拒绝也有话：同一条规矩在两处判（写侧的门、提交时的重交），说的是同一句话——
// 所以它只写在这里一次。panel 那句「判决在面板上按」是给人看的，不是给程序读的。
// 审查通过、还没判：这一段先冻着，谁也不许往里交。写侧的门与重交那条路都念这一句。
// 简称那一半：清单草稿里排版要用它，句子其余部分由排版自己接。
export const judgingNote = (segment) => segment + " 审查通过了、等你判决";

export const frozenUntilJudgement = (segment) =>
  segment + " 审查通过了、等你判决：这一段先冻着，判过之后才收新的交付（判决在面板上按）";

// 清单发出去了、还没人回答：改之前先把清单撤回，否则换掉的是审查者手上的字节。
export const underReview = (segment) =>
  segment + " 的清单已经发出去、还没人回答：这一段在审，不能交付（要改先把清单撤回：deed review --segment " + segment + ' --withdraw --why "…"）';

// 在审的时候撤回一条交付：换掉的正是审查者手上那两份文件，所以只能等结论或先撤回清单。
export const underReviewKeep = (segment) => segment + " 在审：撤回交付会换掉审查者手上那两份文件，等结论或先撤回清单";

// 人的那一下有两个入口：面板上按（via:"panel"），或者在对话里答过、由 agent 把原话记下
// （via:"ask"）。这里给后者——agent 手头正好有一轮对话可以问，不必把人推到浏览器前面。
export const judge = (seat) => ({
  who: "user",
  what: "判决",
  text: `${seat.segment.id} 的审查通过了（${seat.segment.reviewBy ?? "审查者"}）：这一段过不过，问你一句就行，答了把原话记下；也可以自己去面板上按`,
  command: `deed judge ${seat.segment.id} --said "人说的那句话"`,
});


export const signClear = (seat) => ({
  who: "user",
  what: "签收",
  text: `${seat.session.id} 的任务都判过了：问你一句，答了把原话记下；也可以自己去面板上按`,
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


export const sealExempt = (seat) => ({
  who: "agent",
  what: "封存",
  text: `${seat.segment.id} · ${seat.total} 条都交付了，审查设置说这一段不用审（改动只落在免审路径，没人需要审）`,
  command: `deed review --segment ${seat.segment.id} --skip --why "凭什么不用审" `,
});
