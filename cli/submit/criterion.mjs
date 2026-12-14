// cli/submit/criterion.mjs
// 一条标准能不能核。这份文件只回答一个问题：清单上「标准：」那一句，
// 是「当场跑得出来、看得出来的现象」，还是「代码里有什么」。
//
// 后者是这一期吃过的亏：「规模三条进 needsReview」写下的是一条关于实现的断言，
// 后来那三条尺被删，这句话就永远立不住——不是它判错了，是它描述的东西不存在了。
// 现象不会这样过期：现象没了就是真没做到。
// 两种合法写法，别的都不收：期望：<命令> => <要看到的话>；看：<一句看得出的样子>。
// 只拦「点了文件」不够：一条不点文件的断言（「规模三条进 needsReview」）同样是关于实现的，
// 实现被删它就永远立不住。所以收的是写法，不是它有没有提到文件名。
// 前缀对了不算数：后面空着，或者只有一句评价（「我觉得没问题」），照样是什么都没说。
//
// 两种写法各自一条路：期望在 criterion/expected.mjs，看在 criterion/phenomenon.mjs；
// 这里只认前缀、分派、再数一段标准能写几截。
import { PARTS, PREFIX } from "./criterion/patterns.mjs";
import { expectedBad } from "./criterion/expected.mjs";
import { phenomenonBad } from "./criterion/phenomenon.mjs";

const oneBad = (text) => {
  const prefix = PREFIX.exec(text);
  if (!prefix)
    return (
      "标准只认两种写法：期望：<命令> => <一个数，或一句引号里的字>，或者 看：<一个数，或一句引号里的字>。" +
      "「跑得通」「改好了」这种谁都说不清怎么看的话，交给审查者只能靠猜。" +
      "照这样写：标准：期望：npm test => 416 pass"
    );
  const body = text.slice(prefix[0].length).trim();
  if (body === "") return "标准在冒号后面就断了：要写清跑什么、或者看什么";
  if (/^期望/u.test(text)) return expectedBad(body);
  return phenomenonBad(body);
};

export const badCriterion = (text) => {
  const parts = String(text ?? "").split(PARTS).map((one) => one.trim()).filter(Boolean);
  if (parts.length > 5) return "一条标准最多 5 段（用「；」隔开）：再多就不是一条标准，是几件事";
  for (const part of parts) {
    const bad = oneBad(part);
    if (bad) return parts.length > 1 ? "第 " + (parts.indexOf(part) + 1) + " 段：" + bad : bad;
  }
  return null;
};