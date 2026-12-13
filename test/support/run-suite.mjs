// run-suite：跑一遍全量，并在前后各收一次临时工作区。
//
// 为什么要包一层：清理必须发生在「跑之前」和「跑完之后」——只放在跑之前，这一轮建的几千个
// 目录就留到下一轮；只放在跑之后，上一次被杀留下的又没人收。界线是这一轮开始的时刻：
// 跑之前收掉比它早的，跑完之后再跑一次，刚建的那些就都进了界线以内。
import { launchSync } from "../../lib/proc.mjs";
import { sweepWorkspaces } from "../../scripts/test-clean.mjs";

const started = Date.now();
const cleared = sweepWorkspaces(started);
if (cleared > 0) console.log("清理 · 收掉 " + cleared + " 个上一轮留下的临时工作区");
const run = launchSync(process.execPath, ["--test", "--test-concurrency=8"], { stdio: "inherit", timeout: 1800000 });
const again = sweepWorkspaces(Date.now() + 1);
if (again > 0) console.log("清理 · 收掉 " + again + " 个这一轮的临时工作区");
process.exit(run.status ?? 1);