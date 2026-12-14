// cli/verbs/sign/deny.mjs：既没有 --force、也没有 --shelve，工作区也没把签收交给 agent——这句话就是全部。
import { fail } from "../../session.mjs";

export default function deny() {
  fail(
    "签收由人自己做：打开面板（deed panel），在验收屏写下那句原话，按下「签收这一期」。\n" +
      "  账本上会记下谁、什么时候、说了什么——这一个入口是面板。\n" +
      "  当事人明确让你代签：deed sign --force --words \"当事人的原话\" --yes（执行前会再提醒一次）。\n" +
      '  要把这一期搁下：deed sign --shelve --why "为什么"',
  );
}
