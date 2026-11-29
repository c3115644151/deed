// T153：适配器的两条审查路——同一段复用同一个审查者，整期审另开一个。
// 不起真子代理：把宿主给的那几个服务换成记账的替身，断言适配器伸手要了哪一条路。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { workspace } from "./support/lib.mjs";
import { readEvents } from "../lib/store.mjs";
import { fold } from "../core/fold.mjs";
import { reviewDue } from "../core/policy/review/due.mjs";
import { SETTLING_KINDS, settledBriefs } from "../core/policy/review/settled.mjs";
import { deed, addTask, deliverTask, gate , startReview, startPeriodReview} from "./support/cli.mjs";

// 一个够用的宿主：把钩子收进来，服务用替身。
const host = (root, services) => {
  const handlers = new Map();
  const ctx = {
    on(name, fn) {
      handlers.set(name, fn);
    },
    effect(fn) {
      fn();
      return () => {};
    },
    get(name) {
      return services[name];
    },
  };
  return { ctx, handlers };
};

const sessionOf = (root) => ({ header: { cwd: root, id: "s-" + path.basename(root) } });

const waitFor = async (probe, ms = 8000) => {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (probe()) return true;
    await new Promise((one) => setTimeout(one, 60));
  }
  return false;
};

const logText = (root) => {
  try {
    return fs.readFileSync(path.join(root, ".deed", "tmp", "dsh.log"), "utf8");
  } catch {
    return "";
  }
};

test("the same segment's review goes back to the same agent; a period review gets its own", async () => {
  const cwd = workspace("adapter-review");
  assert.equal(deed(cwd, "init", "--said", "开始", "--review", "core/**").status, 0);
  addTask(cwd, "做一", "跑得通");
  fs.writeFileSync(path.join(cwd, "a.md"), "改动\n");
  deliverTask(cwd, "T1", "跑：跑得通");

  const started = [];
  const messaged = [];
  const firstPrompts = [];
  const services = {
    agents: { get: (id) => ({ session: sessionOf(cwd) }) },
    subagents: {
      startContinuable: async (args) => {
        started.push(args.label);
        firstPrompts.push(args.request?.prompt?.[0]?.text ?? "");
        return { childId: "child-" + started.length };
      },
      sendMessage: async (agent, childId, prompt) => {
        messaged.push({ childId, text: prompt?.[0]?.text ?? "" });
      },
      listChildren: async () => [],
    },
  };
  const { ctx, handlers } = host(cwd, services);
  const mod = await import("../adapters/dsh/index.js");
  mod.apply(ctx, {});

  const doc = () => fold(readEvents(cwd));
  assert.equal(reviewDue(doc(), doc().config).kind, "segment", "这一段此刻该审");

  // 出清单只在面板上按（人同意过才开审）：测试按下那一下，再让钩子看到"该落结论"。
  const pressed = startReview(cwd, "S01.1");
  assert.equal(pressed.status, 0, pressed.stderr);
  handlers.get("session/event")(sessionOf(cwd), { type: "turn/start" });
  assert.ok(await waitFor(() => started.length === 1), "起了一个审查者");
  const firstChild = started.length;

  // 第二次问同一段、同一份清单：它还在他手上，不重发。
  handlers.get("session/event")(sessionOf(cwd), { type: "turn/start" });
  assert.ok(await waitFor(() => /还在他手上/u.test(logText(cwd))), "同一份不再发第二遍");
  assert.equal(messaged.length, 0, "一个字都没重发");

  // 判一份不合格、修完再交：这才真的出了第二份清单。同一个人接着判，但只发增量。
  assert.equal(
    deed(cwd, "review", "--segment", "S01.1", "--verdict", "fail", "--result", "T1=unmet", "--rework", "T1", "--why", "没做到").status,
    0,
  );
  fs.writeFileSync(path.join(cwd, "a.md"), "改动 · 第二版\n");
  deliverTask(cwd, "T1", "跑：跑得通 v2", { file: "a.md" });
  assert.equal(startReview(cwd, "S01.1").status, 0, "出第二份清单");
  handlers.get("session/event")(sessionOf(cwd), { type: "turn/start" });
  const sent = await waitFor(() => messaged.length >= 1);
  assert.ok(sent, "把第二份发回给同一个审查者");
  assert.equal(started.length, firstChild, "没有再起一个审查者");
  assert.equal(messaged[0].childId, "child-1", "发回的是第一个那个");
  assert.match(logText(cwd), /重审交给 child-1/u);
  // 第一次发全（清单 + 角色包）；第二份起只发增量，角色包不再重发。
  assert.match(firstPrompts[0], /角色包（怎么审）/u, "第一次要他读角色包");
  assert.doesNotMatch(messaged[0].text, /角色包（怎么审）/u, "复审不重发角色包");
  assert.match(messaged[0].text, /第 \d+ 份清单/u, "复审说清这是第几份");
  assert.match(messaged[0].text, /只判：T1/u, "复审点名要判哪几条");
  assert.ok(messaged[0].text.split("\n").length <= 4, "复审就是几行，不是一份新的说明");
});

test("a period review opens its own agent, not the segment's", async () => {
  const cwd = workspace("adapter-period");
  assert.equal(deed(cwd, "init", "--said", "开始", "--review", "core/**").status, 0);
  addTask(cwd, "做一", "跑得通");
  fs.writeFileSync(path.join(cwd, "a.md"), "改动\n");
  deliverTask(cwd, "T1", "跑：跑得通");

  const started = [];
  const messaged = [];
  const services = {
    agents: { get: () => ({ session: sessionOf(cwd) }) },
    subagents: {
      startContinuable: async (args) => {
        started.push(args.label);
        return { childId: "child-" + started.length };
      },
      sendMessage: async (agent, childId) => {
        messaged.push(childId);
      },
      listChildren: async () => [],
    },
  };
  const { ctx, handlers } = host(cwd, services);
  const mod = await import("../adapters/dsh/index.js");
  mod.apply(ctx, {});

  // 先让段审起一个审查者（清单由人按下才出）：它留在内存里，正是"期审别把清单与角色包发给他"要防的那一个。
  assert.equal(startReview(cwd, "S01.1").status, 0);
  handlers.get("session/event")(sessionOf(cwd), { type: "turn/start" });
  assert.ok(await waitFor(() => started.length === 1), "段审起了一个审查者");
  const segmentHand = started[0];

  // 段审通过、判决、段关闭：此刻轮到期审。
  assert.equal(deed(cwd, "review", "--segment", "S01.1", "--verdict", "pass", "--result", "T1=met").status, 0);
  gate(cwd, { action: "judgement", segment: "S01.1" });
  const doc0 = fold(readEvents(cwd));
  assert.ok(doc0.sessions[0].segments.every((one) => one.closedAt !== null), "段都关了");
  assert.equal(reviewDue(doc0, doc0.config).kind, "period", "轮到期审");

  assert.equal(startPeriodReview(cwd).status, 0, "期审清单也由人按下才出");
  handlers.get("session/event")(sessionOf(cwd), { type: "turn/start" });
  assert.ok(await waitFor(() => started.length === 2), "期审另起了一个");
  assert.equal(messaged.length, 0, "没有把期审清单与角色包发给段审那个审查者");
  assert.notEqual(started[1], segmentHand, "期审的名字与段审不同：" + started[1]);
  assert.match(logText(cwd), /整期/u, "日志里说的是整期那一次");
});

// 收工的审查者收不到新消息（host 那边 sendMessage 照样返回，人已经不在了）：
// 这一段再来一份清单，得另起一个，而不是发给一个结束了的会话。
test("a reviewer that already settled does not get the next brief", async () => {
  const cwd = workspace("adapter-settled");
  assert.equal(deed(cwd, "init", "--said", "开始", "--review", "core/**").status, 0);
  addTask(cwd, "做一", "跑得通");
  fs.writeFileSync(path.join(cwd, "a.md"), "改动\n");
  deliverTask(cwd, "T1", "跑：跑得通");

  const started = [];
  const messaged = [];
  let settle;
  const services = {
    agents: { get: () => ({ session: sessionOf(cwd) }) },
    subagents: {
      startContinuable: async (args) => {
        started.push(args.label);
        // 第一个审查者很快收工（就像真跑完落完结论那样）；第二个留着。
        const result = started.length === 1 ? new Promise((resolve) => { settle = resolve; }) : undefined;
        return { childId: "child-" + started.length, result };
      },
      sendMessage: async (agent, childId, prompt) => {
        messaged.push({ childId, text: prompt?.[0]?.text ?? "" });
      },
      listChildren: async () => [],
    },
  };
  const { ctx, handlers } = host(cwd, services);
  const mod = await import("../adapters/dsh/index.js");
  mod.apply(ctx, {});

  assert.equal(startReview(cwd, "S01.1").status, 0);
  handlers.get("session/event")(sessionOf(cwd), { type: "turn/start" });
  assert.ok(await waitFor(() => started.length === 1), "第一个审查者起来了");

  settle({ stopReason: "completed" });
  assert.ok(await waitFor(() => /审查者收工/u.test(logText(cwd))), "收工那一刻记下来了");

  // 判一份、修完再交，出第二份清单。
  assert.equal(
    deed(cwd, "review", "--segment", "S01.1", "--verdict", "fail", "--result", "T1=unmet", "--rework", "T1", "--why", "没做到").status,
    0,
  );
  fs.writeFileSync(path.join(cwd, "a.md"), "改动 · 第二版\n");
  deliverTask(cwd, "T1", "跑：跑得通 v2", { file: "a.md" });
  assert.equal(startReview(cwd, "S01.1").status, 0, "出第二份清单");
  handlers.get("session/event")(sessionOf(cwd), { type: "turn/start" });
  assert.ok(await waitFor(() => started.length === 2), "另起一个，而不是发给收工的那个");
  assert.equal(messaged.length, 0, "一个字都没发给已经结束的那个");
});

// 一段审查通过之后又交了活：结论过期，该重审。这时候一轮开头问 due 必须出清单、
// 把审查者起起来——不然"该审"这件事只写在 nextAction 里，钩子那边什么都不做，
// 作者只能在对话里说"我在等重审"。
test("a segment that outgrew its pass gets a fresh sheet at the top of a turn", async () => {
  const cwd = workspace("adapter-outgrown");
  assert.equal(deed(cwd, "init", "--said", "开始", "--review", "docs/**").status, 0, "每一条都碰要审的路径");
  addTask(cwd, "做一", "跑得通");
  fs.writeFileSync(path.join(cwd, "a.md"), "一版\n");
  deliverTask(cwd, "T1", "跑：跑得通");
  assert.equal(startReview(cwd, "S01.1").status, 0, "第一份清单");
  assert.equal(
    deed(cwd, "review", "--segment", "S01.1", "--verdict", "pass", "--result", "T1=met").status,
    0,
    "审查通过",
  );

  const started = [];
  const services = {
    agents: { get: () => ({ session: sessionOf(cwd) }) },
    subagents: {
      startContinuable: async (args) => {
        started.push(args.label);
        return { childId: "child-" + started.length, result: new Promise(() => {}) };
      },
      sendMessage: async () => {},
      listChildren: async () => [],
    },
  };
  const { ctx, handlers } = host(cwd, services);
  const mod = await import("../adapters/dsh/index.js");
  mod.apply(ctx, {});

  // 通过之后这一段又进了一条活并交掉：那份结论判的不是现在这份内容了。
  addTask(cwd, "做二", "跑得通");
  fs.writeFileSync(path.join(cwd, "b.md"), "二版\n");
  deliverTask(cwd, "T2", "跑：跑得通", { file: "b.md" });

  // 过期 pass 之后，下一步是人在面板上说"再判一次"，不是钩子自己出清单。
  const state = deed(cwd, "state").stdout;
  assert.match(state, /开始审查|重新开始审查/u, "过期 pass 的下一步是面板上那一下");
  const pressed = startReview(cwd, "S01.1");
  assert.equal(pressed.status, 0, pressed.stderr);
  handlers.get("session/event")(sessionOf(cwd), { type: "turn/start" });
  assert.ok(await waitFor(() => started.length === 1), "过期 pass 之后，按下去就把审查者起起来");
  assert.ok(await waitFor(() => readEvents(cwd).some((one) => one.k === "review.brief" && one.at > new Date(Date.now() - 60000).toISOString())), "新的一份清单进了账本");
});

// 撤回一份清单之后，「有人在判」这件事就该结束了。以前 answeredBriefs 只认 review.log 与
// verdict.pass，撤回的那一份永远算在 busy 里：此后该审的段一律被「已经有人在判」挡住，
// 这个工作区再也起不了审查者——而撤回是设计允许的动作。
test("a withdrawn sheet stops counting as somebody being busy", () => {
  // 撤回是设计允许的收场：判的人一直没答，作者把那一份收回去。
  // 它此后不该再算「有人在判」——否则该审的段会被一句「已经有人在判」永久挡住。
  const brief1 = ".deed/review/S01.1-1.md";
  const brief2 = ".deed/review/S01.2-1.md";
  const events = [
    { k: "review.brief", segment: "S01.1", brief: brief1, at: "2026-11-29T01:00:00.000Z" },
    { k: "review.withdraw", segment: "S01.1", brief: brief1, at: "2026-11-29T01:10:00.000Z" },
    { k: "review.brief", segment: "S01.2", brief: brief2, at: "2026-11-29T02:00:00.000Z" },
  ];
  assert.deepEqual(settledBriefs(events), [brief1], "撤回的那一份也算有过结局");
  const stillOpen = settledBriefs(events).filter((one) => one === brief2);
  assert.deepEqual(stillOpen, [], "第二份还没人答，不在里面");
  assert.ok(SETTLING_KINDS.has("review.withdraw"), "撤回是收场的一种");
});

// 宿主不该自己解账本：「哪几份清单已经有结局」由 due 一并带出来（含撤回）。
test("the due answer carries which sheets are already settled", () => {
  const cwd = workspace("adapter-settled");
  assert.equal(deed(cwd, "init", "--said", "开始", "--review", "core/**").status, 0);
  addTask(cwd, "做一", "跑得通");
  fs.writeFileSync(path.join(cwd, "a.md"), "改动\n");
  deliverTask(cwd, "T1", "跑：跑得通", { file: "a.md" });
  assert.equal(startReview(cwd, "S01.1").status, 0, "出一份清单");
  const asked = JSON.parse(deed(cwd, "review", "--due").stdout.trim().split("\n").at(-1));
  assert.deepEqual(asked.settled ?? [], [], "刚出、还没人答的清单不算有结局");
  assert.equal(deed(cwd, "review", "--segment", "S01.1", "--withdraw", "--why", "判的人一直没答").status, 0);
  const after = JSON.parse(deed(cwd, "review", "--due").stdout.trim().split("\n").at(-1));
  assert.equal((after.settled ?? []).length, 1, "撤回之后那一份算有结局");
  assert.match(after.settled[0], /S01\.1/u, "带的是清单路径");
});

// 起不来的审查者不能留下任何记号：名册上没有他，下一次问 due 还能正常起一个新的。
// 这一条钉的是失败路径——之前只有成功路径有用例，起不来时会安静地把这一段挂住。
test("a reviewer that cannot start leaves no hand behind, and the next ask still works", async () => {
  const cwd = workspace("adapter-spawn-fail");
  assert.equal(deed(cwd, "init", "--said", "开始", "--review", "core/**").status, 0);
  addTask(cwd, "做一", "跑得通");
  fs.writeFileSync(path.join(cwd, "a.md"), "改动\n");
  deliverTask(cwd, "T1", "跑：跑得通");
  assert.equal(startReview(cwd, "S01.1").status, 0, "出一份清单");

  let attempts = 0;
  const services = {
    agents: { get: () => ({ session: sessionOf(cwd) }) },
    subagents: {
      startContinuable: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("spawn 被拒");
        return { childId: "child-late" };
      },
      sendMessage: async () => {},
      listChildren: async () => [],
    },
  };
  const { ctx, handlers } = host(cwd, services);
  const mod = await import("../adapters/dsh/index.js");
  mod.apply(ctx, {});
  handlers.get("session/event")(sessionOf(cwd), { type: "turn/start" });
  assert.ok(await waitFor(() => attempts === 1), "第一次伸手被拒");

  const roster = () => {
    try {
      return JSON.parse(fs.readFileSync(path.join(cwd, ".deed", "tmp", "hands.json"), "utf8").replace(/^\uFEFF/u, ""));
    } catch {
      return {};
    }
  };
  assert.deepEqual(Object.keys(roster()), [], "名册上没留下没起来的那个人");
  assert.match(logText(cwd), /起不来|被拒|起审查者/u, "日志里说了这件事");

  // 再问一次：同样的条件，这一次起得来。
  handlers.get("session/event")(sessionOf(cwd), { type: "turn/start" });
  assert.ok(await waitFor(() => attempts === 2), "第二次照常伸手");
  assert.ok(await waitFor(() => Object.keys(roster()).length === 1), "这一次记下了");
});
