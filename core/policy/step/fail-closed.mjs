// policy/step/fail-closed: 没有阻塞的条目了——旧账本没点名 / 点名的放弃了 / 已经重新交付。
import { namedOf } from "./named.mjs";


export const failClosed = (session, segment, review) => {
  // 旧账本里有点名之前写下的不合格：没有可结清的条目，这一段停在这里，账本不往回改。
  const named = namedOf(session, review);
  if (named.length === 0) return { kind: "fail-new-period", segment, review };
  // 点名的条目改主意不做了：没有活可以重交——但那也要有一份新清单去判"放弃算不算结清"，
  // 旧的已作废，pass 落不下来。
  const gave = named.filter((one) => one.status === "dropped");
  if (gave.length > 0) return { kind: "fail-dropped", segment, review, gave };
  return { kind: "fail-restart", segment, review };
};
