// events/decide: 讨论的四格——一条事件，target 说落进哪一格。
//
//   main      主线（一句话，可改写；每次改写留痕）
//   decided   已定（必须带凭什么与反例）
//   open      未定（必须带卡在哪）
//   rejected  已否（必须带什么条件下可以重新提）
//   overturn  推翻一条已定（带为什么）
//   close     结掉一条未定（把它从「未定」挪走）
// 只有一条事件，但每一格要交代的东西不同：形状在 events/decide/decision.mjs，
// 每一格各自的问题在 events/decide/targets.mjs；这个文件只留 KINDS 与表。
import { check } from "./decide/decision.mjs";

// 四格退场之后，这条事件只剩"读旧行"这一种用处（说清它为什么还留着，放在它被拒的那一句旁边）。
export { DECIDE_RETIRED } from "./decide/decision.mjs";

export const KINDS = ["decision"];

export const VALIDATE = { decision: check };
