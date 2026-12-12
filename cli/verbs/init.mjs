import path from "node:path";
import { nextAction } from "../../core/policy/step.mjs";
import { configDrift } from "../../core/policy/review/drift.mjs";
import { DEFAULT_CONFIG, ensureDirs, readConfigFile, writeConfig } from "../../lib/store.mjs";
import { configOf } from "../init/config.mjs";
import { BLOCK as AGENTS_BLOCK } from "../../lib/words.mjs";
import { ROOT, parse, load, transact, fail, optionalBlock } from "../session.mjs";
import { neighborLines } from "../init/neighbors.mjs";
import { ensureGit, ledgerStanding } from "../init/git.mjs";

// deed 自己需要的运行环境，在接上这个工作区时一次问清：node 版本、git、git 身份。
// 三样都是硬前提——少一样，后面记下的范围都是假的——所以在这里停住，而不是等第一次交付。
const nodeMajor = Number(process.versions.node.split(".")[0]);
const checkNode = () => {
    if (nodeMajor >= 22) return;
    fail("deed 要 node 22 以上，这台是 v" + process.versions.node + "：先升级 node 再来");
};

// 账本进没进版本库：init 建的是这个工作区往后全部历史，说一次比让人过了半年才发现少。
// 只在没跟踪与被挡住时说；已经提交的不必天天提醒。
const ledgerLine = () => {
  const standing = ledgerStanding(ROOT);
  if (standing.state === "tracked") return null;
  return standing.state === "ignored"
    ? "  账本 · 被 " + standing.by + " 挡住了：deed 不改 .gitignore，去掉那一行再 git add .deed，否则历史不进版本库"
    : "  账本 · 还没进版本库：git add .deed（它是这个工作区的历史，跟着工作树一起清理就没了）";
};

export default function init(argv) {
    const { flags } = parse(argv, "init");
    checkNode();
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
    const ledger = before.config;             // 账本里的设置：规则只认这个
    const disk = readConfigFile(ROOT);        // 磁盘上的草稿：init 收下才算数
    const drift = configDrift(ledger, disk);
    if (ledger && !flags.force) {
      console.log("deed: 这个工作区已接入 deed（.deed/config.json 存在）");
      if (drift.length > 0)
        console.log("  磁盘上的设置与账本不一致（" + drift.map((one) => one.key).join("、") + "）；规则只认账本，deed state 也会报告。");
      const again = ledgerLine();
      if (again) console.log(again);
      console.log("  收下磁盘上的值：deed init --force --why \"改动原因\"");
      console.log("  修改设置：deed init --force --port 7317 --why \"改动原因\"（改动会记进账本）");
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
          why: flags.why ?? "init 收下的设置",
          by: "agent",
        }),
        undefined,
        true, // 设置写入账本之前这个目录还不算接过：init 是唯一的例外
      );
    }
    writeConfig(ROOT, config);
    // 执行层从「能不能拍出检查点」开始：没有仓库就没有范围（§17.1）。
    if (repo.note) console.log("  " + repo.note);
    console.log("deed: 建好 " + path.relative(ROOT, p.dir) + "/（账本、配置、临时目录）");
    const standing = ledgerLine();
    if (standing) console.log(standing);
    // 环境只在这里报一次：接上之后每条命令都假定它成立。
    if (repo.env) console.log("  环境 · node " + repo.env.node + "（≥22）· git " + repo.env.git + " · 身份 " + repo.env.ident);

    // init 只接钩子，不开档案：档案是 deed open 的事，轮次由系统的钩子记，
    // 一条命令替任何人「补一句原文」都是在替系统记它记不到的东西。
    const after = load().doc;
    const step = nextAction(after, after.config);
    console.log("  下一步 · " + step.who + " · " + step.what + "：" + step.text);
    console.log("  " + step.command);
    for (const line of optionalBlock(config)) console.log(line);
    // 接入的划界：这个目录里已经有的规范摊开来说一遍，逐条说 deed 不重复管哪一件。
    // 否则「无缝衔接」变成两套规矩各判一次，谁改谁不改就分叉。
    for (const line of neighborLines(ROOT)) console.log(line);
};
