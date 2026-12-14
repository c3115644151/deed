// cli/session/state/pending.mjs：堆着好几期等签时，那一行「去哪一次收完」。
import { hubPort, projectId, readHub } from "../../../lib/projects.mjs";
import { statusOf } from "../../../core/mechanisms/executors/session.mjs";
import { ROOT } from "../base.mjs";

export function pending(doc, open) {
  // 堆着好几期等签时，逐个点不现实：面板的「全部档案」与计划段入口都能一次收完（一次 POST 带 sessions）。
  const pending = doc.sessions.filter((one) => one.id !== open.id && statusOf(one) === "awaiting");
  if (pending.length > 0) {
    // 入口没在跑时给一条能点的地址等于骗人：先说「没在跑」，再给命令；跑着才给地址。
    const live = readHub().runtime?.pid;
    const where = live
      ? "http://127.0.0.1:" + hubPort() + "/p/" + projectId(ROOT) + "/pulse/#/p/" + projectId(ROOT) + "/dossiers"
      : "入口没在跑：先 deed panel";
    console.log("  待签 · " + pending.map((one) => one.id).join("、") + "（" + pending.length + " 期）· 面板「全部档案」可以一次收完：" + where);
  }
}