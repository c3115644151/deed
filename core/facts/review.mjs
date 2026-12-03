// facts/review: 一次审查此刻"在等谁"——清单交出去了在等结论。结论落下之后不锁任何东西。
// 这两问要同时看 items 与 reviews，所以它们单独住在这里，segment 与 task 都来问它。

// 「这份清单还有人在读吗」：答了（answeredBy）或被撤回（withdrawnAt）都算有结局。
// 宿主插件靠它判「谁在判」，所以它只回答事实，不回答"该不该再审"。
export const settledSheet = (brief) => brief.answeredBy !== null || brief.withdrawnAt !== undefined;

// 「还没结局」只写这一处：谁要问反面，问这句，不要自己拼两个 === null。
export const unsettledSheet = (brief) => !settledSheet(brief);

export const settledSheets = (session) => (session?.briefs ?? []).filter(settledSheet).map((one) => one.brief);

export const awaitingVerdict = (session, segment) => {
  // 只有手上最后那一份算数：再出一份清单，前一份没人回答也不再是这一段的"等结论"。
  // 按"有哪一份没被回答"去判，一段只要发过两回就永远解不开——第二份被回答，第一份还挂着 null。
  const last = (session.briefs ?? [])
    .filter((one) => one.scope === "segment" && one.segment === segment.id)
    .at(-1);
  return Boolean(last) && unsettledSheet(last);
};

// 冻结管的是"手上那一份清单里列的条目"：审查者正在读的那些字节不许在他眼下换掉，
// 别的条目照收——它们进的是下一份清单。结论落下之后不再冻：审查不锁段（§17.3）。
// 清单记了它要判哪几条（含义第 36 版起）；更早的清单没记，那时整段都算在审——照旧一律挡，
// 别拿今天的话去回读旧行。
