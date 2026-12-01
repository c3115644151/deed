// cli/submit/path-of.mjs
// 一句话里点的第一个文件名（带常见后缀）。只用来判「这条标准是不是在说实现」，
// 不做别的：它不查这个文件在不在，也不看它属于哪一层。
const PATH = /[A-Za-z0-9_\-./]+\.(?:mjs|js|ts|json|md|yml|yaml|html|css)\b/u;

export const pathOf = (text) => {
  const hit = PATH.exec(String(text ?? ""));
  return hit ? hit[0] : null;
};
