# 这一期的速记

## 两条路逐项比过之后留下的账

补上的：
- 交付行里的数要与 --run 采到的对得上（numbersRefusal）：命令路从前不判，抄来的数照记。
- 交付行写的「期望：命令 => 话」要真跑（runExpectations）：同样是命令路缺的。
- preDirty、reused 与 expects 字段命令路从前不记，现在与 submit 落同一条形状。
- 拒绝的下一步：已交过给 deed task undo 与 deed diff，延后给 undo 或 drop。
- 起点那条链（上一个检查点 → 快照的父 → 空树）只写一处 core/facts/checkpoint.mjs 的 startFor()；两处各写一遍时，同一次交付在命令路与文件路算出两种范围（一边说改了 a.txt、一边说没有改动字节）。守卫：test/task-cli.test.mjs 的 the same delivery lands the same fields whichever door it came through 逐字段比两条路的 task.done。
- 实测：命令路 task done 第一版 --claim 没写数，被新规矩拒（T1 的记录里没有一处写着 --run 跑出来的 12/12），这条拒绝对。

把它当作前提、不判的两处：
- submit --check 只存在文件路：命令路没有「文件差多少没对齐」这件事，因为它不读文件。
- --run 复用的指纹在各路各算，账本里写的是同一形状，值本来就不同（字节不同）。