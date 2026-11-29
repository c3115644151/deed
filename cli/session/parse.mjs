






















import { SPEC, closest } from "../spec.mjs";
import { refused } from "../trace.mjs";



// cli/session/parse.mjs：把命令行那一行认成开关表（SPEC 是唯一的开关来源）。
// 认不出的开关直接拒，并猜最接近的那一个——拼错的开关被静默吞掉是这里要防的事。

export function parse(argv, verb) {
  const spec = SPEC[verb];
  const booleans = new Set(spec.booleans ?? []);
  const repeat = new Set(spec.repeat ?? []);
  const given = new Map();
  const words = [];
  const put = (key, value) => {
    const seen = given.get(key);
    if (seen === undefined) given.set(key, [value]);
    else seen.push(value);
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) {
      words.push(token);
      continue;
    }
    const body = token.slice(2);
    const equals = body.indexOf("=");
    const name = equals > 0 ? body.slice(0, equals) : body;
    if (!spec.flags.includes(name)) {
      const guess = closest(name, spec.flags);
      refused("deed " + verb + " 不认 --" + name + " 这个开关", "malformed");
      throw new Error(
        "deed " + verb + " 不认 --" + name + " 这个开关" +
          (guess ? "：是不是 --" + guess + "？" : spec.flags.length === 0 ? "；deed " + verb + " 不收开关" : "；它认的是 --" + spec.flags.join("、--")),
      );
    }
    if (equals > 0) {
      put(name, body.slice(equals + 1));
      continue;
    }
    if (booleans.has(body)) {
      put(body, true);
      continue;
    }
    const next = argv[i + 1];
    if (next === undefined) {
      put(body, true);
      continue;
    }
    if (next.startsWith("--")) {
      refused("--" + body + " 的值不能以 -- 开头", "malformed");
      throw new Error("--" + body + " 的值不能以 -- 开头：值就是那一串的话，写成 --" + body + '="…"');
    }
    put(body, next);
    i += 1;
  }
  const flags = {};
  for (const [key, values] of given) {
    if (values.length === 1) flags[key] = values[0];
    else if (repeat.has(key)) flags[key] = values;
    else {
      refused("--" + key + " 只收一个值", "malformed");
      throw new Error(
        "--" + key + " 只收一个值，这条命令里写了 " + values.length + " 遍：把要一起说的写成一条（--" + key + '="…"）',
      );
    }
  }
  return { flags, words };
}
