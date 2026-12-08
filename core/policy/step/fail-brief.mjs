// policy/step/fail-brief: 已发出的那份清单是审查者的活：清单发出去、还没人回答，下一步是写结论。
import { freshBrief } from "../review/brief.mjs";


export const failBrief = (session, segment, review) => {
  const handed = freshBrief(session, segment);
  return handed ? { kind: "fail-fresh", segment, review, brief: handed.brief } : null;
};
