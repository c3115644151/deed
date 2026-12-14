// cli/verbs/settings/config.mjs：设置的几格在账本里怎么补默认值、盘上那份镜像怎么写、值怎么印给人看。
import { DEFAULT_CONFIG } from "../../../lib/store.mjs";
import { fail } from "../../session.mjs";

export const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

// 账本里的那几格，缺的用默认值补上：只读时也要有答案。
// gates 里别的名字（deed check --gates 收任意门名）原样带着——改一格不该丢别的门。
export const configOf = (doc) => {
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
export const mirrorOf = (doc, config) => ({
  ...(doc.config ?? {}),
  gates: config.gates,
  board: config.board,
  team: config.team,
  sign: config.sign,
});

export const KEYS = ["team", "sign", "board.port", "gates.commit", "gates.check"];

export const shown = (value) => {
  if (Array.isArray(value)) return value.length === 0 ? "（空）" : JSON.stringify(value);
  if (value && typeof value === "object" && "port" in value) return String(value.port);
  return String(value);
};

// 门命令：一份 JSON 数组，或 none 表示空数组。别的写法不是"差不多"，是读不出来的字符串。
export const listOf = (raw, key) => {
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
