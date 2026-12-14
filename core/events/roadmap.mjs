// events/roadmap: 整体计划——项目目标与计划段。
// 这些行不落在某一期上（s 是 null）：期是工作窗口，整体计划跨期。
// 计划段只是容器：有编号、标题、依赖；它的状态由挂在它下面的期算，不另写一条“完成”。
// 一个事件一块（events/roadmap/<块>.mjs）：这个文件只留 KINDS 与把各支拼起来的表。
import * as set from "./roadmap/set.mjs";
import * as phaseAdd from "./roadmap/phase-add.mjs";
import * as phaseChange from "./roadmap/phase-change.mjs";

export const KINDS = ["roadmap.set", "phase.add", "phase.change"];

export const VALIDATE = Object.assign({}, set.VALIDATE, phaseAdd.VALIDATE, phaseChange.VALIDATE);
