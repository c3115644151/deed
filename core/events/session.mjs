// events/session: 一期怎么开、怎么结束；项目声明与审查设置的改动也在这里。
// 一个块一个模块（events/session/<块>.mjs）：这个文件只留 KINDS 与把各支拼起来的表。
import * as config from "./session/config.mjs";
import * as name from "./session/name.mjs";
import * as open from "./session/open.mjs";
import * as sign from "./session/sign.mjs";

// shelve 只读（`deed sign --shelve` 撤了）。goal.set 有两个入口——`deed goal` 与清单第一行——写的是同一条事实，读的地方只有一处。
export const KINDS = ["config.change","sign","shelve","goal.set","session.name","session.open","focus"];

export const VALIDATE = Object.assign({}, config.VALIDATE, name.VALIDATE, open.VALIDATE, sign.VALIDATE);
