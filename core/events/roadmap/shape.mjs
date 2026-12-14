// events/roadmap/shape: 计划段的写法——编号的形状、字段的清单，以及三条事件共用的两句拒绝。
import { MEANING } from "../shape.mjs";

export const PHASE_ID = /^P\d{1,}$/u;
export const PHASE_FIELDS = ["title", "dependsOn"];

// 编号是一层：P1、P2。分支不写进编号——计划段不是树，顺序由「加入顺序 + dependsOn」决定，
// 一个像 P1b 的号会让读的人以为引擎按层级排，而它只会按数组顺序排（外部反馈 F25）。
export const idShape = (what = "计划段编号") =>
  what + "要写成 P1、P2 这样的形状：编号是一层，分支不写进编号——把从属写成 dependsOn，或者写进标题（deed phase add P6 --title \"P1b · 运行时验证\"）";

export const late = (ev, meaning, kind) => {
  if (meaning < MEANING.roadmap)
    throw new Error(kind + " 是含义第 " + MEANING.roadmap + " 版才有的事件：v 要写 " + MEANING.roadmap);
};
