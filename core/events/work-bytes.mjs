// events/work-bytes: 交付落在哪份字节上、带着哪些文件——内容指纹、字节数与文件清单。
// 指纹不作门，只让当场核对与"交付记录过期"有东西可比。

export const shaShape = (ev) => {
      // 内容指纹：同一路径换成同尺寸的另一份，字节数看不出来，指纹看得出来。
      if (ev.sha !== undefined) {
        if (typeof ev.sha !== "object" || ev.sha === null || Array.isArray(ev.sha))
          throw new Error("task.done 的 sha 要是 {路径: 指纹}");
        for (const [file, one] of Object.entries(ev.sha))
          if (typeof one !== "string" || one.length < 8) throw new Error("task.done 的 sha 里 " + file + " 不是指纹");
      }
};

export const bytesShape = (ev) => {
      if (ev.bytes !== undefined) {
        if (typeof ev.bytes !== "object" || ev.bytes === null || Array.isArray(ev.bytes))
          throw new Error("task.done 的 bytes 要是 {路径: 字节数}");
        for (const [file, size] of Object.entries(ev.bytes))
          if (!Number.isFinite(size) || size < 0) throw new Error("task.done 的 bytes 里 " + file + " 不是字节数");
      }
};

export const filesShape = (ev) => {
      if (ev.files !== undefined) {
        if (!Array.isArray(ev.files)) throw new Error("task.done 的 files 要是 [{ path }] 数组");
        for (const one of ev.files) {
          if (!one || typeof one.path !== "string") throw new Error("task.done 的 files 每一项都要有 path");
        }
      }
};
