// events/work-run: 交付时那条命令自己报了什么——命令原文、退出码、条数、指纹、时刻。
// 数由工具采，账本里有这一格，清单与面板上的数才有出处。

export const runShape = (ev) => {
      if (ev.run !== undefined) {
        const one = ev.run;
        if (!one || typeof one !== "object" || Array.isArray(one))
          throw new Error("task.done 的 run 要是 {command, exit, tests, pass, fail}");
        if (typeof one.command !== "string" || one.command === "")
          throw new Error("task.done 的 run.command 要是那条命令的原文");
        if (!Number.isInteger(one.exit)) throw new Error("task.done 的 run.exit 要是退出码");
        for (const key of ["tests", "pass", "fail"])
          if (one[key] !== null && !Number.isInteger(one[key]))
            throw new Error("task.done 的 run." + key + " 要是条数或 null");
        // 数站在哪一份字节上：指纹与时刻。没有它们就没法判断下一次能不能复用，
        // 也就分不出"同一份字节上的真跑"与"抄来的一句话"。
        if (one.fingerprint !== undefined && typeof one.fingerprint !== "string")
          throw new Error("task.done 的 run.fingerprint 要是那段字节的指纹");
        if (one.at !== undefined && !/^\d{4}-\d{2}-\d{2}T/.test(String(one.at)))
          throw new Error("task.done 的 run.at 要是 ISO 时刻");
        if (one.reused !== undefined && typeof one.reused !== "boolean")
          throw new Error("task.done 的 run.reused 要是 true/false");
        // 这一条要的是退出几：非零的交付（验证失败路径）要在账本上看得出它是「按设计如此」。
        if (one.expectExit !== undefined && (!Number.isInteger(one.expectExit) || one.expectExit < 0 || one.expectExit > 255))
          throw new Error("task.done 的 run.expectExit 要是 0–255 的整数");
      }
};
