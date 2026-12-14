// cli/verbs/hub/port.mjs：端口怎么认——两支各有一个默认（前台用默认号，其余按登记的那个号）。
import { HUB_DEFAULT_PORT } from "../../../lib/projects.mjs";
import { fail } from "../../session.mjs";

export const servePort = (flags) => {
  const port = Number(flags.port ?? HUB_DEFAULT_PORT);
  if (!Number.isInteger(port) || port < 0 || port > 65535) fail("端口要写成 0–65535 的整数：" + String(flags.port));
  return port;
};

export const portOf = (flags) => {
  const port = flags.port === undefined ? null : Number(flags.port);
  if (port !== null && (!Number.isInteger(port) || port < 0 || port > 65535)) fail("端口要写成 0–65535 的整数：" + String(flags.port));
  return port;
};
