// cli/project/shape：项目声明里那三格的写法——分层、子路径的类、项目区。
// 只解字符串，不判断、不记账：判断在 verbs/project.mjs，规则在 core/checks。
// "core=core:,app=cli:core+lib" → [{role:"core",dir:"core",mayImport:[]},{role:"app",dir:"cli",mayImport:["core","lib"]}]
// 左边的「格」可以省：省了就等于目录名——但目录名和范式不一样时（cli 是 app），必须写清它认领哪一格。
export const layersOf = (text) =>
  String(text)
    .split(",")
    .map((one) => one.trim())
    .filter(Boolean)
    .map((one) => {
      const [rest, klass] = one.split("|");
      const [head, may] = rest.split(":");
      const [role, dir] = head.includes("=") ? head.split("=") : [head, head];
      if (!dir || !dir.trim()) throw new Error("分层要写成 格=目录:可以依赖的格|类（依赖用 + 连）：" + one);
      return {
        role: (role ?? "").trim() || dir.trim(),
        dir: dir.trim(),
        mayImport: (may ?? "").split("+").map((x) => x.trim()).filter(Boolean),
        ...(klass && klass.trim() ? { class: klass.trim() } : {}),
      };
    });

// 子路径的类：一层的类可以细分（core 里既有脊柱 core/replay，也有实体 core/policy）。
export const partsOf = (text) =>
  String(text ?? "")
    .split(",")
    .map((one) => one.trim())
    .filter(Boolean)
    .map((one) => {
      const [dir, klass] = one.split("|");
      if (!dir || !klass) throw new Error("子路径要写成 目录|类：" + one);
      return { dir: dir.trim().replace(/\/+$/u, ""), class: klass.trim() };
    });

// 项目区：一条路径要么在某个区里，要么在区外。没写就是全区。
export const areasOf = (text) =>
  String(text)
    .split(",")
    .map((one) => one.trim())
    .filter(Boolean)
    .map((one) => {
      const [dir, kind] = one.split(":");
      if (!dir || !dir.trim()) throw new Error("项目区要写成 目录 或 目录:类型：" + one);
      const clean = dir.trim().replace(/\/+$/u, "");
      return kind && kind.trim() ? { dir: clean, kind: kind.trim() } : { dir: clean };
    });
