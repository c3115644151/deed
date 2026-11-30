import { parse, guard } from "../session.mjs";
import { writeDecide } from "../decide/write.mjs";

// 讨论的四格：一条命令，落哪一格由开关决定。一格一句、一句一行，都留在账本上。
//
//   默认 → 已定（凭什么 + 反例）   --main → 主线（一句话，可改写）
//   --open → 未定（卡在哪）        --reject → 已否（为什么否 + 何时可再提）
//   --overturn D1 → 推翻一条已定    --close O1 → 结掉一条未定
export default function decide(argv) {
  const { flags, words } = parse(argv, "decide");
  guard(() => writeDecide(flags, words.join(" ").trim()));
}
