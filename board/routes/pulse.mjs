// board/routes/pulse：脉冲仪表——原型那一页，接的是这个工作区自己的账本。
//
// 静态件（index.html / style.css / app.js）放在 board/pulse/ 下，运行时只读它们，不读 prototypes/。
// 数据只有一个来源：/pulse/data.js 由 board/pulse/model.mjs 现算，模型从 snapshot 的同一套重放来。
// 写入仍然只有一处：页面按签收时 POST /gate，走的还是 board/gates.mjs 那道闸。
import fs from "node:fs";
import path from "node:path";
import { baseOf } from "./shared.mjs";
import { modelOf } from "../pulse/model.mjs";

const HERE = path.join(import.meta.dirname, "..", "pulse");
const ASSETS = {
  "style.css": "text/css; charset=utf-8",
  "app.js": "text/javascript; charset=utf-8",
  "index.html": "text/html; charset=utf-8",
};
// 页面里 __BASE__ 是静态件的地址，按这个请求自己的前缀算：单工作区 /pulse/，hub 里 /p/<id>/pulse/。
const page = (req) => fs.readFileSync(path.join(HERE, "index.html"), "utf8").replaceAll("__BASE__", baseOf(req));

export const pulseRoute = ({ req, res, url, root }) => {
  const name = url.pathname;
  // 一个工作区只有这一页：根上不再画第二张，人敲 / 只是被带到仪表上。
  if (name === "/") {
    res.writeHead(302, { location: "pulse/", "cache-control": "no-store" });
    res.end();
    return true;
  }
  if (name !== "/pulse" && name !== "/pulse/" && !name.startsWith("/pulse/")) return false;
  const rest = name.replace(/^\/pulse\/?/u, "");
  const json = (body) => {
    res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    res.end(req.method === "HEAD" ? "" : JSON.stringify(body, null, 2) + "\n");
  };
  const send = (type, body) => {
    res.writeHead(200, { "content-type": type, "cache-control": "no-store" });
    res.end(req.method === "HEAD" ? "" : body);
  };

  // 页面本体
  if (rest === "" || rest === "index.html") return (send("text/html; charset=utf-8", page(req)), true);

  // 静态件：只认这三份名字，别的路径不在这条路上
  if (ASSETS[rest] && rest !== "index.html") return (send(ASSETS[rest], fs.readFileSync(path.join(HERE, rest), "utf8")), true);

  if (rest === "model.json") {
    let model;
    try {
      model = modelOf(root);
    } catch (error) {
      model = { error: String(error?.message ?? error), projects: [], detached: { path: path.resolve(root), note: null, cmd: null } };
    }
    json(model);
    return true;
  }

  // 页面要的数据：同一份模型，包成 window.DEED。账本读不动时它也成立——那一页要说哪一行读不动。
  if (rest === "data.js") {
    let model;
    try {
      model = modelOf(root);
    } catch (error) {
      model = {
        zone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        zoneOffset: "+00:00",
        generatedAt: new Date().toISOString(),
        instrument: { name: "DEED", model: "PULSE INSTRUMENT", build: "board /pulse" },
        priority: { title: "这一页读不动", items: [] },
        projects: [],
        detached: { path: path.resolve(root), note: String(error?.message ?? error), cmd: null },
      };
    }
    send("text/javascript; charset=utf-8", "window.DEED = " + JSON.stringify(model) + ";\n");
    return true;
  }
  return false;
};
