import { parse, fail, guard } from "../session.mjs";

// 议题那一层撤了：讨论的产物现在是四格（主线 / 已定 / 未定 / 已否）。
//
// 议题曾经是「把几条要点统合成一件要定下来的事」。要点没了，它就没有可统合的东西，
// 于是成了一个只有出口、没有入口的容器——那正是占位。四格直接回答「定到哪了」，
// 而且每一格都带着它的理由与反例，不必再「成立」一次。
//
// 旧账本里 topic.* 的行照读（事件与 reducer 都留着），只是不再产生新的。
export default function topic(argv) {
  parse(argv, "topic");
  guard(() => {
    fail(
      "议题那一层撤了：讨论的产物是四格——deed decide \"已经定下来的一句\" --why \"凭什么\" --counter \"反例\"；deed brief 看现在定到哪了。",
    );
  });
}
