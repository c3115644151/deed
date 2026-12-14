// events/talk: 谁说了什么。turn 是人开口的那一轮，reply 是我这一侧的原话，point 是从原文里挑出来的要点。
// 一个事件一块（events/talk/<块>.mjs）：这个文件只留 KINDS 与把各支拼起来的表。
import * as reply from "./talk/reply.mjs";
import * as turn from "./talk/turn.mjs";
import * as point from "./talk/point.mjs";

// point.add 只读：要点那一层撤了，旧账本照读，命令面不再产生。
export const KINDS = ["reply","turn","point.add"];

export const VALIDATE = Object.assign({}, reply.VALIDATE, turn.VALIDATE, point.VALIDATE);
