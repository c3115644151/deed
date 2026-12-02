import { parse, fail, guard, transact, targetSession, show } from "../session.mjs";
import { gatesOf } from "../../core/policy/gates.mjs";

// 判决：审查通过之后由人按的那一下。两个入口，账本上分得开——
// 面板上按的写 via:"panel"；在对话里答的，由 agent 把那句原话一起记下来（via:"ask"）。
// 原话不是装饰：签收与判决都是人的决定，账本要读得出人到底说了什么。
export default function judge(argv) {
  const { flags } = parse(argv, "judge");
  guard(() => {
    if (!flags.said) fail('判决要带上人说的那句原话：deed judge S01.1 --said "可以"——对话里答的那一句，原样抄进来');
    const { doc } = transact(flags, (doc0) => {
      const one = targetSession(doc0, flags);
      const gate = gatesOf(doc0, doc0.config).judgement;
      if (!gate.open) fail(gate.why);
      const at = new Date().toISOString();
      return { k: "verdict.pass", s: one.id, segment: gate.segment, by: "user", via: "ask", words: String(flags.said), at };
    });
    show(doc);
    console.log("判决 · " + String(flags.said) + "（人在对话里答的，记在账本上）");
  });
}
