import { parse, fail, guard } from "../session.mjs";

// 议题那一层撤了：讨论的产物是速记与可选计划文档（docs/DESIGN.md）；四格也退场了，
// 现在留下的是这一期的名字、目标句与账本里的原文。
//
// 议题曾经是「把几条要点统合成一件要定下来的事」。要点没了，它就没有可统合的东西，
// 于是成了一个只有出口、没有入口的容器——那正是占位；替它的四格同样只有结论槽，
// 没有主题与起点终点，于是也退了。
//
// 旧账本里 topic.* 的行照读（事件与 reducer 都留着），只是不再产生新的。
export default function topic(argv) {
  parse(argv, "topic");
  guard(() => {
    fail(
      "议题那一层撤了：讨论的产物是速记与可选计划文档（docs/DESIGN.md）；现在留下的是名字、目标句与原文，deed brief 看这一期长什么样。",
    );
  });
}
