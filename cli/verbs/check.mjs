// check：体检的入口——诊断（默认）、治理入口（--govern）、机制清单（--mechanisms）、账本与门（--ledger/--gates）。
//
// 一个动作一个模块（cli/verbs/check/*.mjs）：这个文件只做分派。四支挤在一处时（33 个分支），
// 读的人要在一屏里跨四个动作找自己那一支；拆开之后每一支只答一个问题，加一支也不用改别人。
import { guard, parse } from "../session.mjs";
import govern from "./check/govern.mjs";
import mechanisms from "./check/mechanisms.mjs";
import doors from "./check/doors.mjs";
import diagnose from "./check/diagnose.mjs";

const ROWS = {
  govern,
  mechanisms,
  doors,
  diagnose,
};

export default function check(argv) {
  // 体检：三件事共用这一个入口——项目诊断（默认）、账本能不能重放（--ledger）、
  // 宿主配置的门（--gates）。默认输出是诊断路由：按阻塞、债务、治理分组，每条带出口；
  // --all 保留完整的 13 条明细，供维护者看全貌。
  const { flags, words } = parse(argv, "check");
  guard(() => {
    // 治理入口（从前是 deed govern）：不写账本，除非带 --start。
    const what = flags.govern !== undefined ? "govern"
      : flags.mechanisms ? "mechanisms"
      : flags.ledger || flags.gates ? "doors"
      : "diagnose";
    ROWS[what]({ flags, words });
  });
}
