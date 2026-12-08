// mechanisms/ports: 能力端口的契约。执行器拿到的 `ports` 只能从这里取；实现放在 lib。
export const PORT_METHODS = {
  fs: ["read", "write", "exists", "list"],
  git: ["head", "tree", "diffStat"],
  proc: ["run"],
  clock: ["now"],
};

export function assertPorts(ports) {
  const bad = [];
  for (const [name, methods] of Object.entries(PORT_METHODS)) {
    const one = ports?.[name];
    if (!one || typeof one !== "object") { bad.push(name + " 缺"); continue; }
    for (const method of methods) if (typeof one[method] !== "function") bad.push(name + "." + method + " 缺");
  }
  if (bad.length > 0) throw new Error("能力端口不齐：" + bad.join("、"));
  return ports;
}
