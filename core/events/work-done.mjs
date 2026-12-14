// events/work-done: 交付这一行本身——谁交的、凭的什么、属于哪一批；以及撤回、延后、放弃。
// 交付还要写下文件清单、命令与期望，那几段各答一个问题：见 work-bytes / work-run / work-expects。
// 字节数与内容指纹不写了：审查不判字节（见 core/policy/review/stands.mjs 的注释）。
// 一个事件一块（events/work-done/<块>.mjs）：这个文件只留 KINDS 与把各支拼起来的表——
// pointsAt 仍从这里出口，问「这条交付指着什么」的调用方不用改路。
import * as done from "./work-done/done.mjs";
import * as moves from "./work-done/moves.mjs";

export { pointsAt } from "./work-done/points.mjs";

export const KINDS = ["task.done","task.undo","task.defer","task.drop"];

export const VALIDATE = Object.assign({}, done.VALIDATE, moves.VALIDATE);
