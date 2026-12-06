import path from "node:path";
import { currentSession } from "../../core/policy/session.mjs";
import { nextSessionId } from "../../core/facts/session.mjs";
import { ensureSessionDirs } from "../../lib/session-dir.mjs";
import { nextAction } from "../../core/policy/step.mjs";
import { configDrift } from "../../core/policy/review/drift.mjs";
import { DEFAULT_CONFIG, changedPaths, ensureDirs, readConfigFile, writeConfig, writeSnapshot } from "../../lib/store.mjs";
import { configOf } from "../init/config.mjs";
import { BLOCK as AGENTS_BLOCK } from "../../lib/words.mjs";
import { memoReminder } from "../../lib/memo.mjs";
import { ROOT, parse, load, transact, fail, optionalBlock } from "../session.mjs";
import { neighborLines } from "../init/neighbors.mjs";
import { ensureGit } from "../init/git.mjs";

export default function init(argv) {
    const { flags, words } = parse(argv, "init");
    // Printing the block is the only way deed helps a workspace describe it
    // without writing into files it does not own; it must therefore work before
    // init has touched anything, and must not touch anything itself.
    if (flags["print-agents"]) {
      console.log(AGENTS_BLOCK);
      return;
    }
    // 执行层从「能不能拍出检查点」开始：没有自己的仓库就没有范围（§17.1）。
    // 这一条放在最前面：连仓库都没有时，后面记下的每一条范围都是假的。
    const repo = ensureGit(ROOT);
    if (!repo.ok) fail(repo.note);
    const p = ensureDirs(ROOT);
    const { doc: before } = load();
    const ledger = before.config;             // 账本里的审查设置：规则只认这个
    const disk = readConfigFile(ROOT);        // 磁盘上的草稿：init 收下才算数
    const drift = configDrift(ledger, disk);
    if (ledger && !flags.force) {
      console.log("deed: 这个工作区已经接过钩子（.deed/config.json 在）");
      if (drift.length > 0)
        console.log("  注意：磁盘上的审查设置和账本不一致（" + drift.map((one) => one.key).join("、") + "）；规则只认账本，deed state 也会提这一句报出来。");
      console.log("  要收下磁盘上的值：deed init --force --why \"为什么改\"");
      console.log("  要改审查设置：deed init --force --port 7317 --why \"为什么改\"（改动会记进账本）");
      for (const line of optionalBlock(ledger ?? disk ?? DEFAULT_CONFIG)) console.log(line);
      return;
    }
    // 「哪些路径必须审」这一条声明已经撤掉（§17.4）：审查没有门，声明没有读者。
    // 旧账本里 config.change 的 review 格照读，只是不再有新的。
    const { config, changes } = configOf(flags, ledger, disk, fail);
    for (const { key, from, to } of changes) {
      transact(
        {},
        () => ({
          k: "config.change",
          s: null,
          key,
          from,
          to,
          why: flags.why ?? "init 收下的审查设置",
          by: "agent",
        }),
        undefined,
        true, // 审查设置落盘之前这个目录还不算接过：init 是唯一的例外
      );
    }
    writeConfig(ROOT, config);
    // 基线只在**第一次接这个目录**时抬一次：账本里还没有审查设置，说明工作区从此刻开始被记账。
    // --force 改设置不是"从此刻开始"——无条件抬基线会把等着被交付的改动吃掉，
    // 下一条交付看起来什么都没动（cli/submit/after.mjs 那句「只有真交付过才刷新」是同一条道理）。
    if (ledger === null) writeSnapshot(ROOT, changedPaths(ROOT).now);
    // 执行层从「能不能拍出检查点」开始：没有仓库就没有范围（§17.1）。
    if (repo.note) console.log("  " + repo.note);
    console.log("deed: 建好 " + path.relative(ROOT, p.dir) + "/（账本、审查清单、配置）");

    const said = flags.said ?? words.join(" ");
    // 第一份档案：有人在开场说了一句，才开出来（编号由账本给），再记第一轮。
    // 没说就不开——一个空工作区不该凭空多出一份档案，deed open 随时能开。
    if (said) {
      let first = currentSession(before);
      if (!first) {
        const opened = transact(flags, (doc0) => ({ k: "session.open", s: null, id: nextSessionId(doc0) }), undefined, true);
        first = currentSession(opened.doc);
        ensureSessionDirs(ROOT, first);
      }
      transact(flags, () => ({ k: "turn", s: first.id, who: flags.who ?? "user", said }));
      console.log("  记下第一轮，档案 " + first.id + " 已经开出来 · " + path.relative(ROOT, ensureSessionDirs(ROOT, first)).split(path.sep).join("/"));
      // 开档案那一刻提一次备忘（D69）：这是唯一提它的地方。
      const line = memoReminder(ROOT);
      if (line) console.log("  " + line);
    }
    const after = load().doc;
    const step = nextAction(after, after.config);
    console.log("  下一步 · " + step.who + " · " + step.what + "：" + step.text);
    console.log("  " + step.command);
    for (const line of optionalBlock(config)) console.log(line);
    // 接入的划界：这个目录里已经有的规范摊开来说一遍，逐条说 deed 不重复管哪一件。
    // 否则「无缝衔接」变成两套规矩各判一次，谁改谁不改就分叉。
    for (const line of neighborLines(ROOT)) console.log(line);
};
