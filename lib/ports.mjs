// ports: 能力端口的实现。执行器只拿到这个对象，不直接 import fs / git / proc / clock。
import fs from "node:fs";
import path from "node:path";
import { launchSync } from "./proc.mjs";
import { diffStat, headOf, listTree } from "./checkpoint.mjs";

const git = (root, args, env = {}) =>
  launchSync("git", args, { cwd: root, encoding: "utf8", env: { ...process.env, ...env } });

export function portsFor(root, { env = process.env } = {}) {
  return {
    fs: {
      read: (one) => fs.readFileSync(path.resolve(root, one), "utf8"),
      write: (one, text) => {
        const file = path.resolve(root, one);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, text, "utf8");
      },
      exists: (one) => fs.existsSync(path.resolve(root, one)),
      list: (one) => fs.readdirSync(path.resolve(root, one)),
    },
    git: {
      head: () => headOf(root),
      tree: (sha) => listTree(root, sha),
      diffStat: (from, to, paths = []) => diffStat(root, from, to, paths),
    },
    proc: {
      run: (argv, options = {}) => {
        if (!Array.isArray(argv) || argv.length === 0) throw new Error("proc.run 要一个非空 argv");
        const r = launchSync(argv[0], argv.slice(1), {
          cwd: options.cwd ?? root,
          encoding: "utf8",
          env: { ...env, ...(options.env ?? {}) },
        });
        return { code: r.status ?? -1, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
      },
    },
    clock: {
      now: () => new Date().toISOString(),
    },
  };
}
