// cli/init/neighbors.mjs：这个目录里已经有的规范——摊开给人看，逐条说 deed 不重复管哪一件。
//
// 只读、只看名字与几个关键字段：不解析别人的文档，也不写任何文件。
// 为什么要有这一段：接入一个已有规范的项目，冲突面靠人自己想，想漏了就是两套规矩各判一次。
import fs from "node:fs";
import path from "node:path";

const read = (file) => {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return null;
  }
};

const scriptsOf = (root) => {
  const text = read(path.join(root, "package.json"));
  if (text === null) return null;
  try {
    const json = JSON.parse(text);
    const names = Object.keys(json.scripts ?? {});
    return names.length > 0 ? names : [];
  } catch {
    return [];
  }
};

// 一条邻居 = 一行要说给人听的话：它管什么，deed 这边对应的是哪一句。
export const neighbors = (root) => {
  const out = [];
  const exists = (rel) => fs.existsSync(path.join(root, rel));
  for (const [rel, what, note] of [
    ["AGENTS.md", "给 agent 的规则", "deed 不读、不改；其中可判定的那几条可以换成机制（deed init --print-agents 看能接管什么）"],
    ["CLAUDE.md", "给 agent 的规则", "deed 不读、不改；同一批规则的两份副本，改一处要改两处"],
    ["CONTRIBUTING.md", "怎么贡献", "deed 只接管「放行」那一段，其余流程归它"],
    ["README.md", "对外说明", "deed 不掺和"],
  ]) {
    if (exists(rel)) out.push({ where: rel, what, note });
  }
  const workflows = (() => {
    const dir = path.join(root, ".github", "workflows");
    try {
      return fs.readdirSync(dir).filter((one) => one.endsWith(".yml") || one.endsWith(".yaml"));
    } catch {
      return [];
    }
  })();
  if (workflows.length > 0) out.push({ where: ".github/workflows/", what: "CI 跑什么（" + workflows.length + " 份）", note: "要让账本认它，写进交付：期望：<命令> => <要看到的话>" });
  const scripts = scriptsOf(root);
  if (scripts !== null) {
    const named = ["test", "lint", "typecheck", "build"].filter((one) => scripts.includes(one));
    out.push({ where: "package.json scripts", what: named.length > 0 ? named.join("、") : "（没有 test/lint/typecheck）", note: "deed project --check \"npm test\" 之后，交付必须带着它的结果" });
  }
  for (const [rel, what] of [
    [".eslintrc", "代码规则"],
    ["eslint.config.js", "代码规则"],
    ["tsconfig.json", "类型检查"],
    ["pyproject.toml", "Python 项目的配置与规则"],
    ["Cargo.toml", "Rust 项目的配置与规则"],
  ]) {
    if (exists(rel)) out.push({ where: rel, what, note: "代码形状归它管，deed 不另立一套" });
  }
  return out;
};

export const neighborLines = (root) => {
  const list = neighbors(root);
  if (list.length === 0) return [];
  return [
    "",
    " 这个目录里已经有的规范（deed 不读、不改，也不重复管）",
    ...list.map((one) => "   " + one.where.padEnd(22, " ") + one.what + "  → " + one.note),
  ];
};
