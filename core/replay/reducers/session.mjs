// session 域：一期怎么开、怎么结束；项目声明、审查设置、目的的改动也在这一域。
// 纯重放：doc 与 ev 进，改 doc；不读盘、不看时钟。
// 一个 kind 一个函数（reducers/session/<块>.mjs 里各答一个问题）；这个文件只留把各支拼起来的表。
import * as open from "./session/open.mjs";
import * as project from "./session/project.mjs";
import * as config from "./session/config.mjs";
import * as close from "./session/close.mjs";

export const HANDLERS = Object.assign({}, open.HANDLERS, project.HANDLERS, config.HANDLERS, close.HANDLERS);
