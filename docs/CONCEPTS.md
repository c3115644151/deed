# CONCEPTS · 一个概念改起来要碰几处

> 由 `deed concepts --write` 生成，别手改。半径 = 写者 + 读它的文件数：数越小，改这个概念越省力。
> 读，是两种真实耦合：import 那个模块；或者在别的模块里碰同一个字段。评论里提到不算。

| 概念 | 写者 | 半径 | 读它的地方 |
|---|---|---|---|
| ask | `core/facts/ask-state.mjs` | 1 | `core/replay/reducers/legacy.mjs` |
| review | `core/facts/review-state.mjs` | 3 | `core/replay/reducers/segment.mjs`、`core/replay/reducers/verdict.mjs`、`core/replay/verdict/apply.mjs` |
| segment | `core/facts/segment-state.mjs` | 3 | `core/replay/reducers/segment.mjs`、`core/replay/reducers/verdict.mjs`、`core/replay/verdict/apply.mjs` |
| session | `core/facts/session-state.mjs` | 6 | `core/facts/segment.mjs`、`core/replay/reducers/delivery.mjs`、`core/replay/reducers/session.mjs`、`core/replay/reducers/talk.mjs`、`core/replay/reducers/topic-create.mjs`、`core/replay/reducers/work-carry.mjs` |
| task | `core/facts/task-state.mjs` | 6 | `core/replay/reducers/delivery.mjs`、`core/replay/reducers/segment.mjs`、`core/replay/reducers/verdict.mjs`、`core/replay/reducers/work-carry.mjs`、`core/replay/reducers/work.mjs`、`core/replay/verdict/apply.mjs` |
| topic | `core/facts/topic-state.mjs` | 4 | `core/replay/reducers/talk.mjs`、`core/replay/reducers/topic-confirm.mjs`、`core/replay/reducers/topic-create.mjs`、`core/replay/reducers/work.mjs` |

字段：ask（closedAt、state、decision、why2） · review（voidedAt、voidedBy、voidedWhy、supersededBy、overturned） · segment（touchedAt、plannedAt、sealedBy、sealedWhy、sealedByReview、reviewedAt、reviewedBy、reviewAt、reviewBy、reviewVerdict、verdict、judgedAt、closedAt） · session（closedAt、goal、closeKind、sign、words、title、points、topics、segments） · task（status、evidence、deferredWhy、touchedAt、revived、undone、changedCriteria、title） · topic（points、body、state、establishedAt、establishedBy、releasedAt、releasedBy、absorbedBy、exported、exportedAt）
