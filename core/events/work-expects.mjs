// events/work-expects: 交付时它说会看到的那段话——命令原文与必须印出来的期望。
// 说得出会看到什么的那几条，真跑过才算数，所以账本记下这一段。

export const expectsShape = (ev) => {
      if (ev.expects !== undefined) {
        if (!Array.isArray(ev.expects) || ev.expects.length === 0)
          throw new Error("task.done 的 expects 要是 [{command, want}]");
        for (const one of ev.expects) {
          if (!one || typeof one !== "object" || Array.isArray(one))
            throw new Error("task.done 的 expects 一条要写成 {command, want}");
          if (typeof one.command !== "string" || one.command === "")
            throw new Error("task.done 的 expects 里那条命令要是原文");
          if (typeof one.want !== "string" || one.want === "")
            throw new Error("task.done 的 expects 里那条期望要是原文");
        }
      }
};
