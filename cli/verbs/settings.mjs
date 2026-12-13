// settings: 这个工作区的开关——现在各是什么、改它敲哪条命令、改完落在哪里。
//
// 读是常态：不带参数时把每一格印出来，没写过设置的工作区印的是默认值。
// 写只有一个入口：一条 config.change 进账本，再把 .deed/config.json 写成账本那一份的镜像。
// 盘上那份是镜像，不是规则——规则只从账本重放出来（与 init 同一条路）。
import { DEFAULT_CONFIG, writeConfig } from "../../lib/store.mjs";
import { mechanismState } from "../../core/mechanisms/state.mjs";
import { ROOT, parse, load, guard, transact, fail } from "../session.mjs";

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

// 账本里的那几格，缺的用默认值补上：只读时也要有答案。
// gates 里别的名字（deed check --gates 收任意门名）原样带着——改一格不该丢别的门。
const configOf = (doc) => {
  const saved = doc.config ?? {};
  return {
    gates: {
      ...(saved.gates ?? {}),
      commit: saved.gates?.commit ?? DEFAULT_CONFIG.gates.commit,
      check: saved.gates?.check ?? DEFAULT_CONFIG.gates.check,
    },
    board: { ...(saved.board ?? {}), port: saved.board?.port ?? DEFAULT_CONFIG.board.port },
    team: saved.team ?? DEFAULT_CONFIG.team,
    sign: saved.sign ?? DEFAULT_CONFIG.sign,
  };
};

// 盘上那份照账本写：旧账本里别的格（例如撤掉的 review）原样留着，不因为改一格就丢。
const mirrorOf = (doc, config) => ({
  ...(doc.config ?? {}),
  gates: config.gates,
  board: config.board,
  team: config.team,
  sign: config.sign,
});

const KEYS = ["team", "sign", "board.port", "gates.commit", "gates.check"];

const shown = (value) => {
  if (Array.isArray(value)) return value.length === 0 ? "（空）" : JSON.stringify(value);
  if (value && typeof value === "object" && "port" in value) return String(value.port);
  return String(value);
};

// 门命令：一份 JSON 数组，或 none 表示空数组。别的写法不是"差不多"，是读不出来的字符串。
const listOf = (raw, key) => {
  const text = String(raw).trim();
  if (text === "none") return [];
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return fail(key + " 要写成 JSON 数组（字符串里套数组），或者 none 表示空数组：" + text);
  }
  if (!Array.isArray(parsed) || parsed.some((one) => typeof one !== "string"))
    return fail(key + " 要写成字符串的 JSON 数组，例如 " + '["npm test"]');
  return parsed;
};

// 一格新的值：账本里那一格的键、旧值、新值，外加印给人看的旧值/新值。
// 键与印出来的键不总相同——board.port 与 gates.commit 各自写进它们那一整个对象，
// 所以「已改」那一行印的是这一格自己那个数，不是整个对象。
const changeOf = (doc, key, raw) => {
  const now = configOf(doc);
  if (key === "team") {
    const to = String(raw).trim();
    if (to !== "solo" && to !== "team") return fail("team 只收 solo 或 team：" + raw + "（solo 是单人推进，team 是多 agent）");
    return { key, from: now.team, to, was: now.team, now: to };
  }
  if (key === "sign") {
    const to = String(raw).trim();
    if (to !== "user" && to !== "agent") return fail("sign 只收 user 或 agent：" + raw + "（user 是面板上人按，agent 是命令面过一次签收闸）");
    return { key, from: now.sign, to, was: now.sign, now: to };
  }
  if (key === "board.port") {
    const port = Number(String(raw).trim());
    if (!Number.isInteger(port) || port < 0 || port > 65535)
      return fail("board.port 要写成 0–65535 的整数：" + raw + "；例如 deed settings board.port 7317 --why \"为什么\"");
    return { key: "board", from: now.board, to: { ...now.board, port }, was: now.board.port, now: port };
  }
  if (key === "gates.commit") {
    const commit = listOf(raw, key);
    return { key: "gates", from: now.gates, to: { ...now.gates, commit }, was: now.gates.commit, now: commit };
  }
  if (key === "gates.check") {
    const check = listOf(raw, key);
    return { key: "gates", from: now.gates, to: { ...now.gates, check }, was: now.gates.check, now: check };
  }
  return fail(
    "没有这个设置：" + key + "\n" +
      "  能改的是：" + KEYS.join("、") + "\n" +
      '  例如：deed settings team solo --why "这个工作区就我一个人"',
  );
};

// 只读那一屏：每格一行「键 · 现在的值 · 改它会怎样」，下一行是能照抄的命令。
function printSettings(config, states) {
  console.log("");
  console.log("设置 · 账本是规则，.deed/config.json 是它的镜像");
  console.log("  team · " + config.team + " · 这个工作区有几个执行者；solo 时 deed delegate 不派活");
  console.log('    deed settings team team|solo --why "为什么"');
  console.log("  sign · " + config.sign + " · 签收谁按；agent 时 deed sign --words \"…\" 过一次签收闸就能记账");
  console.log('    deed settings sign user|agent --why "为什么"');
  console.log("  board.port · " + config.board.port + " · 这个工作区单独预览（deed serve）用的端口；入口的号在 ~/.deed/hub.json");
  console.log('    deed settings board.port 7317 --why "为什么"');
  console.log("  gates.commit · " + shown(config.gates.commit) + " · 提交前要按顺序跑的命令");
  console.log("    deed settings gates.commit '[\"npm test\"]' --why \"为什么\"（none 清空）");
  console.log("  gates.check · " + shown(config.gates.check) + " · 体检时按顺序跑的门");
  console.log("    deed settings gates.check '[\"npm test\"]' --why \"为什么\"（none 清空）");
  console.log("");
  console.log("机制 · " + states.length + " 条 · 启用 " + states.filter((one) => one.on).length);
  for (const one of states)
    console.log("  " + (!one.installed ? "✗" : one.on ? "✓" : "—") + " " + one.id + " · " + one.tier + " · 默认 " + one.default + (one.installed ? "" : " · 未装"));
  console.log('    deed mechanism enable <id> · deed mechanism disable <id>（--why "为什么"）');
  console.log("");
  console.log('改一格：deed settings <键> <值> --why "为什么"；全部开关的细节不在这一屏，按上面那行照抄');
}

export default function settings(argv) {
  const { flags, words } = parse(argv, "settings");
  guard(() => {
    const { doc } = load();
    const config = configOf(doc);
    const key = String(words[0] ?? "").trim();
    if (!key) {
      printSettings(config, mechanismState(doc));
      console.log("");
      console.log("下一步看 deed state");
      return;
    }
    const raw = words[1];
    if (raw === undefined) fail("要改成什么：" + key + " 后面再写一个值；例如 " + 'deed settings team solo --why "为什么"');
    const why = String(flags.why ?? "").trim();
    if (!why) fail('改设置要写清为什么：--why "…"（这一改会进账本，谁都能看到）');

    const made = changeOf(doc, key, raw);
    if (same(made.from, made.to)) {
      console.log("没变 · " + key + " 现在就是 " + shown(made.now) + "；账本与 .deed/config.json 都没动");
      return;
    }
    let written = made;
    const { doc: after } = transact(flags, (doc0) => {
      written = changeOf(doc0, key, raw);
      return { k: "config.change", s: null, key: written.key, from: written.from, to: written.to, why, by: "user" };
    });
    writeConfig(ROOT, mirrorOf(after, configOf(after)));
    console.log("已改 · " + key + " · " + shown(written.was) + " → " + shown(written.now) + " · 为什么：" + why + " · 账本与 .deed/config.json 都写了");
    console.log("下一步看 deed state");
  });
}
