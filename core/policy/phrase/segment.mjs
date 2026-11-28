// policy/phrase/segment: 段上那几句人话——判决、签收、交付、补文件、免审封存。
export const judge = (seat) => ({
  who: "user",
  what: "判决",
  text: `${seat.segment.id} 的审查通过了（${seat.segment.reviewedBy ?? "审查者"}）：这一段过不过，等你判`,
  command: "deed panel",
});


export const signClear = (seat) => ({
  who: "user",
  what: "签收",
  text: `${seat.session.id} 的任务都判过了，等你一句话结束`,
  command: "deed panel",
});


export const signBlocked = (seat) => ({
  who: "user",
  what: "签收",
  text: seat.blockers.join("；"),
  command: "deed panel",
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
  text: `${seat.bare.map((one) => one.id).join("、")} 的交付没记下文件：在清单里重新勾一次，submit 按工作区自己称`,
  command: `deed submit`,
});


export const sealExempt = (seat) => ({
  who: "agent",
  what: "封存",
  text: `${seat.segment.id} · ${seat.total} 条都交付了，审查设置说这一段不用审（改动只落在免审路径，没人需要审）`,
  command: `deed review --segment ${seat.segment.id} --skip --why "凭什么不用审" `,
});
