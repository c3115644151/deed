// 分派表跟着动词一起长：kind 有、动词有，两条都用守卫看住。
// 没有这一条，加一个动词或改一个 kind 之后，「这一步能用什么」会静悄悄地过期。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { BY_KIND, ANYTIME, verbsFor } from "../core/policy/verbs.mjs";
import { SPEC } from "../cli/spec.mjs";

const HERE = path.join(import.meta.dirname, "..", "core", "policy", "phrase", "index.mjs");

test("every step kind maps to verbs, and every verb it names exists", () => {
  const text = fs.readFileSync(HERE, "utf8");
  const kinds = [...text.matchAll(/^\s+"?([a-z][a-z-]+)"?:/gmu)].map((one) => one[1]).filter((one) => one !== "import");
  assert.ok(kinds.length > 10, "读到的 kind 太少，说明这条守卫本身坏了：" + kinds.length);
  for (const kind of kinds) {
    assert.ok(BY_KIND[kind], "这一步（" + kind + "）没有分派表：加一个 kind 就要给它一张表");
  }
  const known = new Set(Object.keys(SPEC));
  for (const [kind, verbs] of Object.entries(BY_KIND)) {
    for (const verb of verbs) assert.ok(known.has(verb), kind + " 指着不存在的动词：" + verb);
  }
  for (const verb of ANYTIME) assert.ok(known.has(verb), "常备用动词不存在：" + verb);
  assert.deepEqual(verbsFor("deliver").slice(0, 1), ["task"], "这一步最短的那条命令是 task");
});