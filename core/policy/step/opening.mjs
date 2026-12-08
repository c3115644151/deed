// policy/step/opening: 还没有段——范围说完就在清单里写第一条条目，段跟着条目开出来。
export const openingSeat = (session) => (session.segments.length === 0 ? { kind: "open-segment" } : null);
