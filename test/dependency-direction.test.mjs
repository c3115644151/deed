import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.join(import.meta.dirname, "..");
const AREAS = ["core", "lib", "board", "cli", "adapters"];
const ALLOWED = {
  core: ["core"],
  lib: ["core", "lib"],
  board: ["core", "lib", "board"],
  cli: ["core", "lib", "board", "cli"],
  adapters: ["core", "lib", "adapters"],
};

const files = (dir) => {
  const out = [];
  const walk = (one) => {
    for (const name of fs.readdirSync(one, { withFileTypes: true })) {
      const full = path.join(one, name.name);
      if (name.isDirectory()) {
        if (name.name === "node_modules" || name.name === ".tmp") continue;
        walk(full);
      } else if (/\.(mjs|js)$/u.test(name.name)) out.push(full);
    }
  };
  if (fs.existsSync(dir)) walk(dir);
  return out;
};

const areaOf = (file) => path.relative(ROOT, file).split(path.sep)[0];

test("layers only import downward", () => {
  const bad = [];
  for (const area of AREAS) {
    for (const file of files(path.join(ROOT, area))) {
      const text = fs.readFileSync(file, "utf8");
      for (const match of text.matchAll(/from\s+"(\.{1,2}\/[^"]+)"/gu)) {
        const target = path.resolve(path.dirname(file), match[1]);
        if (!fs.existsSync(target)) continue;
        const targetArea = areaOf(target);
        if (!AREAS.includes(targetArea)) continue;
        if (!ALLOWED[area].includes(targetArea)) {
          bad.push(path.relative(ROOT, file) + " -> " + path.relative(ROOT, target));
        }
      }
    }
  }
  assert.deepEqual(bad, []);
});
