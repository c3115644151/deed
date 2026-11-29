// cli/submit/say.mjs：整批落不下去时，那一屏话。一句话一条，位置有就印位置。
// verb 与 --check 都从这里说，所以它不属于任何一条路。
import { fail } from "../session.mjs";

// 位置有就印（清单第几行、哪一条）；没有的是整批级的（清单本身不成立）。
export const sayRefusals = (refusals) => {
  const lines = refusals.map(
    (one, at) => "  " + (at + 1) + ". " + (one.where === null ? "" : one.where + "：") + one.why,
  );
  fail(
    "清单有 " + refusals.length + " 处落不下去，账本一个字都没动：\n" + lines.join("\n") +
      "\n  一次报全了：改完直接再 submit，不用一条一条试",
  );
};
