// replay/reducers/session/project: 项目声明——工作区可以是项目，也可以只是干活的地方。
// 纯重放：doc 与 ev 进，改 doc；不读盘、不看时钟。
export const HANDLERS = {
  "project.declare": (doc, ev) => {
    doc.project = {
      at: ev.at,
      by: ev.by ?? null,
      shape: ev.shape,
      background: ev.background ?? "",
      layers: (ev.layers ?? []).map((one) => {
        const dir = String(one.dir).replace(/^\/+|\/+$/gu, "");
        // 角色是"这个目录在范式里算哪一格"：目录名可以跟范式不一样（cli 是 app），
        // 但要说清它是哪一格，否则"结构对不对"就没有可判的东西。
        return {
          role: String(one.role ?? dir).replace(/^\/+|\/+$/gu, ""),
          dir,
          mayImport: Array.isArray(one.mayImport) ? [...one.mayImport] : [],
          // 结构类：脊柱/实体/通道/支撑。没写就是没声明，检查按路径默认。
          ...(one.class ? { class: one.class } : {}),
        };
      }),
      extras: (ev.extras ?? []).map((one) => String(one).replace(/^\/+|\/+$/gu, "")),
      // 项目区：diff 的计算范围。没声明过就是全区（空数组＝不缩小）。
      areas: (ev.areas ?? []).map((one) => ({
        dir: String(one.dir).replace(/^\/+|\/+$/gu, ""),
        ...(one.kind === undefined ? {} : { kind: String(one.kind) }),
      })),
      // 合格标准（project.checks）已经下线：逼每条交付去跑一个可能与这条活无关的命令，
      // 跑不了就要编。旧账本里的声明照读成 checks，新声明收不到它（§17.4）。
      checks: (ev.checks ?? []).map((one) => ({ command: String(one.command), ...(one.want === undefined ? {} : { want: String(one.want) }) })),
      // 子路径的类（可选）：一层的类可以细分。
      ...((ev.parts ?? []).length
        ? { parts: (ev.parts ?? []).map((one) => ({ dir: String(one.dir).replace(/^\/+|\/+$/gu, ""), class: one.class })) }
        : {}),
    };
    return;
  },
};
