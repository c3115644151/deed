// cli/verbs/delegate/stage.mjs：--spawn 那一半——把任务包写进适配器的队列，等它来取。
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { ROOT } from "../../session.mjs";

export default ({ session, take, worker, rows, prompt }) => {
  const dir = path.join(ROOT, ".deed", "tmp", "delegate");
  fs.mkdirSync(dir, { recursive: true });
  const id = randomUUID();
  const safe = worker.replace(/[^A-Za-z0-9_-]/gu, "-").slice(0, 24) || "worker";
  const file = path.join(dir, session.id + "-" + safe + "-" + id.slice(0, 8) + ".json");
  fs.writeFileSync(file, JSON.stringify({ id, session: session.id, segment: take.id, worker, tasks: rows.map((one) => one.id), prompt, at: new Date().toISOString() }, null, 2) + "\n", "utf8");
  return file;
};
