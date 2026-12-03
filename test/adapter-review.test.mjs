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
import { deed, addTask, deliverTask, startReview, startPeriodReview, growToThree } from "./support/cli.mjs";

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

// 会话的 id 在顶层（盯账那条线按它记水线），根目录在 header 里。
const sessionOf = (root) => ({ id: "s-" + path.basename(root), header: { cwd: root, id: "s-" + path.basename(root) } });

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
  assert.equal(deed(cwd, "init", "--said", "开始").status, 0);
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
  assert.match(logText(cwd), /清单在等结论/u, "一轮开头只说一句，不替 agent 起人");
  assert.equal(started.length, 1, "还是那一个审查者");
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
  assert.equal(deed(cwd, "init", "--said", "开始").status, 0);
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

  // 段审通过；最后一条活交完，这一段自己就关了（判决退场，§17.3）：此刻轮到期审
  // （期审要三段起，先把这一期补到三段）。
  assert.equal(deed(cwd, "review", "--segment", "S01.1", "--verdict", "pass", "--result", "T1=met").status, 0);
  growToThree(cwd);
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
  assert.equal(deed(cwd, "init", "--said", "开始").status, 0);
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

// 一段审查通过、活也交完了：这一段由活自己关（§17.3），之后加的活落在下一段。
// 通过的那份结论仍在案上（新活不在它判的那份清单里），也没有「等你判决」这一步了；
// 审查是可选的工具，下一段要不要出清单是 agent 的判断，钩子只说出来、不自己起人。
test("work added after a pass lands in the next segment, and the hook starts no second reader", async () => {
  const cwd = workspace("adapter-outgrown");
  assert.equal(deed(cwd, "init", "--said", "开始").status, 0, "每一条都碰要审的路径");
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

  // 通过之后又进了一条活并交掉：上一段已经由活关了，这一条落在新的一段（S01.2），
  // 不在那份清单上——它既不顶掉上一段的结论，也不在结论里。
  addTask(cwd, "做二", "跑得通");
  fs.writeFileSync(path.join(cwd, "b.md"), "二版\n");
  deliverTask(cwd, "T2", "跑：跑得通", { file: "b.md" });

  // 结论没有因为后来交的活被顶掉：那一段关着、结论在案，新活是下一段自己的事。
  const one = fold(readEvents(cwd));
  const first = one.sessions[0].segments[0];
  assert.equal(first.verdict, "pass", "通过的那份结论仍在案");
  assert.equal(first.closedAt !== null, true, "这一段由活自己关着");
  assert.match(deed(cwd, "state").stdout, /签收/u, "下一步是签收：审查是可选的，不挡签收");
  assert.doesNotMatch(deed(cwd, "state").stdout, /等你判决|判决通过/u, "判决那一层不在了");
  handlers.get("session/event")(sessionOf(cwd), { type: "turn/start" });
  assert.ok(await waitFor(() => /该出清单了/u.test(logText(cwd))), "钩子只说下一段可以审");
  assert.equal(started.length, 0, "钩子不自己起审查者：出不出清单是 agent 的判断");
});

// 宿主不该自己解账本：「哪几份清单已经有结局」由 due 一并带出来（含撤回）。
test("the due answer carries which sheets are already settled", () => {
  const cwd = workspace("adapter-settled");
  assert.equal(deed(cwd, "init", "--said", "开始").status, 0);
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
  assert.equal(deed(cwd, "init", "--said", "开始").status, 0);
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

  // 账本再动一次（agent 又记了一件事）：那一拍上照常伸手，这一次起得来。
  assert.equal(deed(cwd, "say", "再试一次").status, 0, "账本动一下");
  assert.ok(await waitFor(() => attempts === 2, 12000), "第二次照常伸手");
  assert.ok(await waitFor(() => Object.keys(roster()).length === 1), "这一次记下了");
});

// 期审同一份清单只发一次：adapters 里 deliverOnce 原来写着 due.kind === "period" ? null，
// 于是「这一份还在他手上」对期审永不生效——同一份清单在 6 秒里被交给五个审查者，
// 最后撞上 subagent 上限。这条用例读源码记下那句判断（adapters 不在 deed 的重放范围内）。
test("a period sheet handed out once is not handed out again", async () => {
  const source = fs.readFileSync(new URL("../adapters/dsh/index.js", import.meta.url), "utf8");
  assert.doesNotMatch(source, /due\.kind === "period" \? null/u, "期审的防重不能整条扔掉");
  assert.match(source, /const incremental = due\.kind !== "period";/u, "只有段审走增量，期审新的一份换一双手");
});


// T183：一轮开头不再替 agent 起人。起与不起是 agent 的判断，它用一条命令把清单发出去；
// 钩子只在「账本动过」那一拍上起人——那一刻是它刚敲完的结果，不是它的猜测。
test("a turn does not start a reviewer; the ledger moving after a sheet does", async () => {
  const cwd = workspace("adapter-no-hand");
  assert.equal(deed(cwd, "init", "--said", "开始").status, 0);
  addTask(cwd, "做一", "跑得通");
  fs.writeFileSync(path.join(cwd, "a.md"), "改动\n");
  deliverTask(cwd, "T1", "跑：跑得通");

  const started = [];
  const services = {
    agents: { get: () => ({ session: sessionOf(cwd) }) },
    subagents: {
      startContinuable: async (args) => {
        started.push(args.label);
        return { childId: "child-" + started.length };
      },
      sendMessage: async () => {},
      listChildren: async () => [],
    },
  };
  const { ctx, handlers } = host(cwd, services);
  const mod = await import("../adapters/dsh/index.js");
  mod.apply(ctx, {});

  // 清单还没出门：一轮开头只有「该出清单了」这句话，谁也没被起。
  handlers.get("session/event")(sessionOf(cwd), { type: "turn/start" });
  assert.ok(await waitFor(() => /该出清单了|清单在等结论/u.test(logText(cwd))), "只说一句");
  assert.deepEqual(started, [], "一轮开头不起人");

  // agent 自己把清单发出去：这是它的判断，钩子只是被动接了这件事。
  const sheet = deed(cwd, "review", "--segment", "S01.1");
  assert.equal(sheet.status, 0, "agent 自己出清单：" + sheet.stdout + sheet.stderr);
  assert.ok(await waitFor(() => started.length === 1, 12000), "清单出门之后系统才起人");
});
