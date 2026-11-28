// policy/sign/pin-stop: 要审的段里，有交付什么也没指着——签收前得先记下它指着什么。
import { needsReview } from "../review/gate.mjs";
import { unpinned } from "../task.mjs";


export const pinStop = (config, session) => {
  if (!config) return [];
  const bare = session.segments
    .filter((segment) => needsReview(config, session, segment))
    .flatMap((segment) => unpinned(session, segment));
  if (bare.length === 0) return [];
  return [
    "这些交付什么也没指着（" +
      bare.map((one) => one.id).join("、") +
      "）：要么记下一个文件，要么在交付里写一条当场能跑出来的 期望：",
  ];
};
