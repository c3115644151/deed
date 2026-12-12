// mechanisms/nodes: 动作节点的词表。卡上的 owns.nodes 只能从这里取；新增节点先入表。
export const NODES = {
  "turn.start": "一轮开始，宿主把这一轮的原文交进来",
  "turn.interrupt": "用户在非讨论域插话",
  "plan.closed": "一段清单闭合",
  "delivery.check": "一条交付在核对",
  "delivery.recorded": "一条交付写进账本",
  "review.launch": "审查者被叫起来",
  "review.request": "这一段请求审查",
  "review.verdict": "审查结论写进账本",
  "sign.ready": "下一步是签收",
  "sign.request": "签收这一格被请求",
  "sign.pressed": "人在面板上按下签收",
  "session.closed": "一期结束",
  "session.archived": "一期之后开下一期",
  "roadmap.phase": "整体计划里的一段：开始、完成、换字段",
  "host.connected": "宿主钩子接上",
  "panel.opened": "面板被打开",
};

export const NODE_IDS = Object.keys(NODES);

export const isNode = (id) => Object.hasOwn(NODES, id);
