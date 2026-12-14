// cli/submit/run/reuse.mjs：账本里有没有同一份字节上跑过的同一条命令。
//
// 有就复用那一次：不说，读的人会以为刚又跑了一遍。
export const reusedRun = (events, command, fingerprint) => {
  for (let at = events.length - 1; at >= 0; at -= 1) {
    const one = events[at];
    if (one.k !== "task.done" || !one.run) continue;
    if (one.run.command !== command || !one.run.fingerprint) continue;
    if (one.run.fingerprint !== fingerprint) continue;
    return one.run;
  }
  return null;
};