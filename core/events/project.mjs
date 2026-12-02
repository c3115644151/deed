// events/project：工作区被声明成项目这一行的形状。
// 它说的是结构与背景：哪一格在哪个目录、能依赖谁，以及这一层属于哪种结构角色。
import { MEANING, meaningOf, need } from "./shape.mjs";

export const VALIDATE = {
  "project.declare": (ev, meaning) => {
      if (meaningOf(ev) < MEANING.projectDeclared)
        throw new Error("project.declare 是含义第 25 版才有的事件：v 要写 " + MEANING.projectDeclared);
      need(ev, "shape");
      if (typeof ev.shape !== "string" || ev.shape.trim() === "") throw new Error("project.declare 缺少 shape");
      for (const layer of ev.layers ?? []) {
        if (!layer || typeof layer.dir !== "string" || layer.dir.trim() === "")
          throw new Error("project.declare 的每一层都要写 dir：收到 " + JSON.stringify(layer));
        if (layer.role !== undefined && typeof layer.role !== "string")
          throw new Error("project.declare 的 role 要是一个名字：" + JSON.stringify(layer.role));
        // 类只说结构角色：脊柱（有序、唯一）／实体（会增长）／通道（只翻译）／支撑。
        if (layer.class !== undefined && !["spine", "entity", "channel", "support"].includes(layer.class))
          throw new Error("project.declare 的 class 只能是 spine/entity/channel/support：" + JSON.stringify(layer.class));
        if (layer.mayImport !== undefined && !Array.isArray(layer.mayImport))
          throw new Error("project.declare 的 mayImport 要是数组：" + JSON.stringify(layer.mayImport));
      }
      // 合格标准：这个项目自己说「怎么算合格」。它是一条命令与要看到的那个结果，
      // 交付与结论要对它回答——deed 不替项目定标准，只记「跑过没有、结果是什么」。
      if (ev.checks !== undefined) {
        if (!Array.isArray(ev.checks)) throw new Error("project.declare 的 checks 要是数组：" + JSON.stringify(ev.checks));
        for (const one of ev.checks) {
          if (!one || typeof one.command !== "string" || one.command.trim() === "")
            throw new Error("checks 的每一条都要写 command：收到 " + JSON.stringify(one));
          if (one.want !== undefined && typeof one.want !== "string")
            throw new Error("checks 的 want 要是一句话：" + JSON.stringify(one.want));
        }
      }
      // 子路径的类：一层的类可以细分（core 里既有脊柱 core/replay，也有实体 core/policy）。
      for (const part of ev.parts ?? []) {
        if (!part || typeof part.dir !== "string" || part.dir.trim() === "")
          throw new Error("project.declare 的每个子路径都要写 dir：" + JSON.stringify(part));
        if (!["spine", "entity", "channel", "support"].includes(part.class))
          throw new Error("project.declare 的子路径 class 只能是 spine/entity/channel/support：" + JSON.stringify(part.class));
      }
      if (ev.extras !== undefined && !Array.isArray(ev.extras))
        throw new Error("project.declare 的 extras 要是数组：" + JSON.stringify(ev.extras));
      if (ev.background !== undefined && typeof ev.background !== "string")
        throw new Error("project.declare 的 background 要是一段文字");
      return;
  },
};

export const KINDS = ["project.declare"];
