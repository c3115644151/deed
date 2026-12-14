// cli/verbs/sign/title.mjs：账本上这一期叫什么——没定名就用目标句，连目标都没有就照实写。
export const titleOf = (one) => one.title ?? one.goal?.text ?? "（没写名字的一期）";
