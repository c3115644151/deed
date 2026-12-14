// cli/submit/criterion/phenomenon.mjs：「看：<一句看得出的样子>」这一种写法。
//
// 只剩评价词的一句话不是现象，是态度；指着代码文件的是关于实现的断言——实现一改它就作废。
import { ANCHOR, FILLER, IMPL } from "./patterns.mjs";

export function phenomenonBad(body) {
  // 只剩评价词的一句话，去掉了那层词之后什么都没有——它不是现象，是态度。
  const rest = body.replace(FILLER, "").replace(/[\s，。！？、~…·:：,.]/gu, "");
  if (rest === "") return "标准只剩一句评价（" + body + "）：说清当场要看到什么，评价由审查者自己下";
  // 指着代码文件的先拒：哪怕后面跟了个数（「scale.mjs 里有 3 条规模尺」），
  // 那仍是关于实现的断言——实现一改它就作废，这一期正是这么吃过亏。
  if (IMPL.test(body))
    return "「看：」不要指着代码文件（" + body.match(IMPL)[0] + "）：那是在描述实现，实现一改标准就作废——写它跑出来的数、屏上的字。要跑那条命令，用「期望：<命令> => <要看到的话>」";
  if (ANCHOR.test(body)) return null;
  return "「看：」后面要指得出一个数或一句引号里的字：「" + body + "」只是一句话，谁也不知道看哪里";
}