// 人只在面板上出手：命令行那条路关掉了，因为「人按的」与「程序跑的」必须在账本上分得开：
// 面板只收本机、只收同源，落下的行写着 by 与 via:"panel"。
//
// 这一层只做一件事：按下去之后写什么。哪一格开着、为什么关着，在 core/policy/gates.mjs。
// 六种按法各一文件，这里只分派。
import { reviewStart } from "./gate/review-start.mjs";
import { signGate } from "./gate/sign.mjs";
import { judgementGate } from "./gate/judgement.mjs";
import { topicEstablish, topicRelease } from "./gate/topics.mjs";
import { periodReview } from "./gate/period-review.mjs";

const demand = (text) => {
  const error = new Error(text);
  error.isGateRefusal = true;
  throw error;
};

// 按下其中一个：写一行、返回写完的文档。条件不满足就抛（消息就是面板上那句话）。
export function applyGate(root, action = {}) {
  const kind = String(action.action ?? "");
  if (kind === "review-start") return reviewStart(root, action);
  if (kind === "period-review") return periodReview(root, action);
  if (kind === "sign") return signGate(root, action);
  if (kind === "judgement") return judgementGate(root, action);
  if (kind === "topic-establish") return topicEstablish(root, action);
  if (kind === "topic-release") return topicRelease(root, action);
  demand("面板不认这个闸：" + (kind || "（空）"));
}
