// events/work-bytes: 交付带着哪些文件——一段路径清单，没有别的了。
// 从前这里还有字节数（bytes）与内容指纹（sha）两条形状校验：审查不判字节之后，
// 写的一侧不再产出这两个字段；旧账本里带着它们的行照读，也不因为它们缺了就算坏账。

export const filesShape = (ev) => {
      if (ev.files !== undefined) {
        if (!Array.isArray(ev.files)) throw new Error("task.done 的 files 要是 [{ path }] 数组");
        for (const one of ev.files) {
          if (!one || typeof one.path !== "string") throw new Error("task.done 的 files 每一项都要有 path");
        }
      }
};
