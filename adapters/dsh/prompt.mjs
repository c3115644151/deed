// adapters/dsh/prompt：要交给审查者的那几行字，以及 --due 答案里那三个小问题的读法。
//
// 它是通道里唯一「说给人听」的地方：第一次要角色包 + 清单，复审只给这一次变化的部分。
// 除了这两段文字，它还回答三件小事：这一份绑在哪个名字上、第几份、要重判哪几条——
// 三个答案都来自 --due 的 JSON，适配器不再自己去解清单的 Markdown 或数目录。
import path from "node:path";

export const handKey = (due) => String(due?.hand ?? "");

// 这一份要重判哪几条由 --due 的答案给（账本上 brief.tasks 记着）。
// 适配器不去解清单的 Markdown：那是排版，改一次标题层级就会静悄悄发一个空列表。
export const redoIds = (due) => due?.redo ?? [];

// 这是这一段的第几份清单：账本数得出来（--due 的答案里带 nth）。
export const countBriefs = (due) => due?.nth ?? 1;

// 第一次：角色包 + 清单，一起读。复审：同一个人接着判，角色包不再发——
// 上一份他已经读过，重发一遍只是让他把同一段话再读一次。
export const promptFor = (root, due, { deed, nth = 1, redo = [] }) => {
  const segment = due.kind === "period" ? null : due.segment;
  const verdict = segment
    ? deed + " review --segment " + segment + " --verdict pass --result-all met"
    : deed + " review --all --verdict pass";
  const fail = segment
    ? deed + " review --segment " + segment + " --verdict fail --rework T1,T2 --why \"为什么\""
    : deed + " review --all --verdict fail --rework S01.1 --why \"为什么\"";
  if (nth > 1) {
    // 复审：同一个人接着判。角色包、方法、边界他都知道，这里只给这一份的
    // 变量部分——清单在哪、哪几条要判、结论怎么落。多一个字都是让他重读。
    const only = redo.join("、");
    return [
      "这一段还是你在审：第 " + nth + " 份清单。上一份判过的沿用，这次只判" + (only ? "：" + only : "「要重判的」那几条") + "。",
      "清单：" + path.join(root, due.brief),
      "落结论：" + verdict,
      "        " + fail,
    ].join("\n");
  }
  return [
    "你是 deed 的审查者，只回答一件事：这份清单上写的标准，在这一份字节上成立不成立。",
    "",
    "清单（审什么）：" + path.join(root, due.brief),
    "角色包（怎么审）：" + path.join(root, due.guide ?? ""),
    "",
    "先读角色包，再读清单，逐条核；每条给一个判断（达成／未达成／无法判断）与依据（命令、输出、文件:行）。",
    "",
    "结论用命令落（账本只有一个写入口，别直接改账本）：",
    "  " + verdict,
    "不合格：",
    "  " + fail,
    "",
    "不要改工作区里的任何文件：你判的是别人交付的那一份字节。",
  ].join("\n");
};
