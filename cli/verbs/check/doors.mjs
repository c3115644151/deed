// cli/verbs/check/doors.mjs：两扇门——账本能不能重放（--ledger）、宿主配置的门（--gates）。
import { checkGates, checkLedger } from "../../ledger.mjs";
import { ROOT, load } from "../../session.mjs";

export default function doors({ flags, words }) {
  if (flags.ledger) checkLedger(ROOT);
  if (flags.gates) checkGates(ROOT, words, load().doc.config ?? {});
}
