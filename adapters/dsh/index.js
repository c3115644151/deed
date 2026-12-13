/**
 * deed 的 DSH 适配器：把客户端里真实发生的事交回工作区的账本。
 *
 * 它只做三件机械的事，一个判断都不做：
 *   1. 原文——人说的话由这个钩子交给 `deed say`，agent 不必转述；同一个消息号只交一次。
 *   2. 惯例——用户开口后的第一个模型步，按当前域递一句现场（系统提示词段，不是冒充用户说的话）：
 *      用户在非讨论域插话时，只描述现场与当前域，判断留给 agent。
 *   3. 审查——一轮开头问一句 `deed review --due`；账本上出现机制关心的事件
 *      （segment.plan / task.done / review.brief）再问一次，不是每条变化都问。
 *      有该审的就起一个审查者（同一段复用同一个），交给他清单、角色包与结论文件；
 *      结论由他写进结论文件、自己敲 deed review --submit，这里不代写。
 *
 * 边界（写在代码里，不是写在文档里）：
 *   - 钩子里任何异常都吞掉：适配器不能把这一轮带下来。
 *   - 不读也不改宿主的配置，不替人装东西。
 *   - 不写人闸（签收、议题出口）：那是人答的。签收由人在面板上按下；
 *     只有当事人明确让 agent 代签时，才用 deed sign --force --words "…" --yes，钩子不代答。
 *   - 卸载即无残留：只写工作区自己的 .deed/。
 */
import fs from "node:fs";
import path from "node:path";
import { launchSync, launch } from "../../lib/proc.mjs";
// deed 自己的临时根：系统 TEMP 不可用时它退到仓库里的 .tmp/，绝不在 cwd 下造 undefined/temp。
import { pollVerdicts } from "./verdicts.mjs";
import { promptFor as deedPromptFor } from "../../core/mechanisms/executors/prompt.mjs";
import { mechanismsFor } from "../../core/mechanisms/dispatch.mjs";
import { readEvents, readSince } from "../../lib/store.mjs";
import { fold } from "../../core/fold.mjs";
import { enabledOf } from "../../core/mechanisms/state.mjs";
import { MECHANISMS } from "../../core/mechanisms/registry.mjs";
import { countBriefs, handKey, promptFor, redoIds } from "./prompt.mjs";
import { spawnChild } from "./spawn.mjs";

export const name = "deed-dsh";
export const inject = ["sessions"];

const REVIEW_TIMEOUT_MS = 30 * 60 * 1000;

// 热重载发生的时候，钩子里还没有任何事件，拿不到工作区路径。记下最近一次见过的那一个，
// 只为在重载那一刻留一行日志——否则"到底重载了没有"只能靠猜。
let lastRoot = null;
let pendingInfo = null; // 只写一次：这次重载之后的第一行日志里带上 hmr 的实况

// 一段消息里的纯文本：reasoning、工具块、图片都不算"说了什么"。
const textOf = (content) =>
  (content ?? [])
    .filter((part) => part?.type === "text" && typeof part.text === "string")
    .map((part) => part.text)
    .join("\n")
    .trim();

const clip = (value, max = 400) => {
  const text = typeof value === "string" ? value : JSON.stringify(value ?? null);
  return text.length > max ? text.slice(0, max) + "…" : text;
};

const markHook = (root) => {
  try {
    fs.mkdirSync(path.join(root, ".deed", "tmp"), { recursive: true });
    fs.writeFileSync(path.join(root, ".deed", "tmp", "hook"), JSON.stringify({ via: "deed-dsh", at: new Date().toISOString() }) + "\n", "utf8");
  } catch {}
};

/** 工作区里有没有接过 deed：没有 .deed/ 就不用管这个会话。 */
const boundRoot = (root) => {
  try {
    return fs.existsSync(path.join(root, ".deed"));
  } catch {
    return false;
  }
};

/**
 * 走哪条命令跑 deed：工作区里有 cli/deed.mjs 就用它，否则用 PATH 上的 deed。
 * 注意不能用 process.execPath —— 这个进程是宿主自己（Electron/DSH），不是 node；
 * 拿它去跑脚本等于把宿主再启动一遍。NODE 由环境给，默认 PATH 上的 node。
 */
const NODE = process.env.DEED_NODE || "node";

// 适配器自己躺在 deed 仓库里（adapters/dsh/），所以它的兄弟就是 CLI：
// 装上之后仍然指得到同一个程序，不用先全局安装、也不用把路径抄进配置。
const SIBLING = path.join(import.meta.dirname, "..", "..", "cli", "deed.mjs");

/**
 * 走哪条命令跑 deed。顺序：配置里写的 → 工作区自带的 cli/deed.mjs →
 * 适配器旁边的 CLI（同一个仓库）→ PATH 上的 deed。
 */
const deedInvocation = (root, config) => {
  const exists = (file) => {
    try {
      return Boolean(file) && fs.existsSync(file);
    } catch {
      return false;
    }
  };
  if (typeof config?.deed === "string" && config.deed.trim() !== "")
    return { command: NODE, prefix: [path.resolve(config.deed.trim())] };
  const local = path.join(root, "cli", "deed.mjs");
  if (exists(local)) return { command: NODE, prefix: [local] };
  if (exists(SIBLING)) return { command: NODE, prefix: [SIBLING] };
  return { command: "deed", prefix: [] };
};

export function apply(ctx, config = {}) {
  const live = new Map(); // 会话 id → 活着的 agent（起子代理要用「精确的在线父级」）
  // hand → { childId }：同一个段的重审交给同一个审查者。写入账本是因为重启之后内存就空了，
  // 而"这一段一直由同一个人判"这件事不该因为宿主重启而换人。
  const hands = new Map();
  let handsRoot = null;
  const handsFile = (root) => path.join(root, ".deed", "tmp", "hands.json");
  const loadHands = (root) => {
    if (handsRoot === root) return;
    handsRoot = root;
    try {
      const saved = JSON.parse(fs.readFileSync(handsFile(root), "utf8"));
      for (const [key, one] of Object.entries(saved ?? {})) if (one?.childId && !hands.has(key)) hands.set(key, one);
    } catch {
      // 没有就没有：第一次起审查者的时候自然会写出来。
    }
  };
  const saveHands = (root) => {
    try {
      fs.mkdirSync(path.join(root, ".deed", "tmp"), { recursive: true });
      fs.writeFileSync(handsFile(root), JSON.stringify(Object.fromEntries(hands), null, 1), "utf8");
    } catch (err) {
      note(root, "存审查者名册失败 · " + clip(err?.message ?? err, 160));
    }
  };
  const inflight = new Set(); // 正在起/正在发的那一个 hand，防止同一份材料被起两次
  const workerInflight = new Set(); // 正在起的 worker 请求
  const workerDir = (root) => path.join(root, ".deed", "tmp", "delegate");
  const logFile = (root) => path.join(root, ".deed", "tmp", "dsh.log");

  const note = (root, line) => {
    if (root) lastRoot = root;
    if (pendingInfo !== null && root) {
      line = pendingInfo + " | " + line;
      pendingInfo = null;
    }
    try {
      fs.mkdirSync(path.join(root, ".deed", "tmp"), { recursive: true });
      fs.appendFileSync(logFile(root), new Date().toISOString() + "  " + line + "\n");
    } catch {}
  };

  // 状态读数：deed state --json 的整份口径（adapter 不去解人类文案）。一轮只问一次，
  // 存在会话 id 上；turn/start 时清掉，下一轮重新问。
  // 它跟别的命令一样关掉面板：读一个数是读，不是"现在就要用页面"——钩子把面板拉起来，
  // 一轮一条，那台机器上就多出一串没人开过的页面。
  const stateCache = new Map();
  const stateNow = (root) => {
    if (stateCache.has(root)) return stateCache.get(root);
    let state = null;
    try {
      const { command, prefix } = deedInvocation(root, config);
      const run = launchSync(command, [...prefix, "state", "--json"], {
        cwd: root,
        encoding: "utf8",
        env: { ...process.env, DEED_NO_PANEL: "1", DEED_NODE: NODE, DEED_ERROR_JSON: "1" },
        timeout: 10000,
      });
      if (run.status === 0) state = JSON.parse(run.stdout) ?? null;
    } catch {
      state = null;
    }
    stateCache.set(root, state);
    return state;
  };
  const phaseNow = (root) => stateNow(root)?.phase ?? null;

  // 主人由客户端这一侧给：它已经知道自己是哪个会话，不必让 agent 自述名字（D67）。
  const runDeed = (root, args, input, extraEnv) => {
    const { command, prefix } = deedInvocation(root, config);
    const run = launchSync(command, [...prefix, ...args], {
      cwd: root,
      encoding: "utf8",
      env: { ...process.env, DEED_NO_PANEL: "1", DEED_NODE: NODE, DEED_ERROR_JSON: "1", ...(extraEnv ?? {}) },
      timeout: 30_000,
      input,
    });
    return {
      code: run.status,
      out: String(run.stdout ?? "").trim(),
      err: String(run.stderr ?? "").trim(),
      why: run.error ? String(run.error.message ?? run.error) : "",
    };
  };

  // 同一个命令的异步版：due 那一问在每个节拍上都会发生，同步跑会把宿主的事件循环
  // 挡上几十毫秒；钩子不该让用户等它。
  const runDeedAsync = (root, args, input) =>
    new Promise((resolve) => {
      const { command, prefix } = deedInvocation(root, config);
      const child = launch(command, [...prefix, ...args], {
        cwd: root,
        env: { ...process.env, DEED_NO_PANEL: "1", DEED_NODE: NODE },
      });
      let out = "";
      let err = "";
      // 裁定只写一次：close 与 kill 之后的 error 都会来，第二次再说就没人听了。
      let settled = false;
      const finish = (result) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(result);
      };
      const timer = setTimeout(() => {
        // 超时也要把这一次交回去：只 kill 不结算，等在那里的人永远等不到下次机会。
        try {
          child.kill();
        } catch {}
        finish({ code: -1, out: String(out).trim(), err: String(err).trim(), why: "deed 命令超过 30 秒没有回应" });
      }, 30_000);
      timer.unref?.();
      child.stdout.on("data", (chunk) => (out += chunk));
      child.stderr.on("data", (chunk) => (err += chunk));
      child.on("error", (error) => finish({ code: 1, out, err, why: String(error?.message ?? error) }));
      child.on("close", (code) => finish({ code, out: String(out).trim(), err: String(err).trim(), why: "" }));
      if (input !== undefined) child.stdin.end(input);
    });

  // ---- 1. 原文 ------------------------------------------------------------------
  // 人说的话由钩子交来：话仍是人说的，只是通道写着 hook。同一个消息号交过就不再交。
  ctx.on("session/event", (session, event) => {
    try {
      const root = session?.header?.cwd;
      if (!root || !boundRoot(root)) return;
      markHook(root);
      if (!session?.header?.parentSession && session?.header?.origin !== "subagent") watch(session);
      // 子代理（审查者）的会话不是这一场对话：它的开场提示词不是人说的，
      // 它的答复也不进账本，惯例也不往它那里塞。
      const sub = session?.header?.parentSession !== undefined || session?.header?.origin === "subagent";
      const type = event?.type;

      // 一轮开始：这一轮要问一次「有没有值得记下的判断」。挂在 turn/start 上而不是
      // 用户消息上——实测 user/message 落在第一个 pre-step 之后，那时注入已经错过了。
      if (type === "turn/start") {
        if (!sub) askPoint.add(session.id);
        // 新一轮开头重新问一次阶段：上一轮的读数不带给这一轮。
        if (!sub) stateCache.clear();
        // 上一轮排着的那条已经送到：清掉记号，下一批结论才轮得到排队。
        const row = watchers.get(session?.id);
        if (row) row.queued = false;
        checkDue(session, { hand: false }).catch((err) => note(root, "审查钩子异步出错 · " + clip(err?.message ?? err, 200)));
        checkWorkers(session).catch((err) => note(root, "worker 钩子异步出错 · " + clip(err?.message ?? err, 200)));
        return;
      }

      // 人说的话：记一轮。系统注入的那几条（指令链、运行时上下文、技能目录、deed 自己的提醒）
      // 不是人说的，一律不进账本。
      if (type === "user/message") {
        if (sub) return;
        if (event.data?.source?.kind !== "user") return;
        const text = textOf(event.data?.content);
        const mid = typeof event.data?.id === "string" ? event.data.id : null;
        if (!text || !mid) return;
        askPoint.add(session.id);
        const run = runDeed(root, ["say", "--from", "dsh:" + session.id + ":" + mid], text, { DEED_OWNER: "dsh:" + session.id });
        if (run.code !== 0) note(root, "say 失败 · " + clip(run.why || run.err || run.out, 200));
        return;
      }

      // 我说的话：原文的另一半。只取文本：reasoning 与工具块不进账本。
      if (type === "assistant/message") {
        if (sub) return;
        const message = event.data?.message;
        if (!message || message.role !== "assistant") return;
        const text = textOf(message.content);
        const mid = typeof message.id === "string" ? message.id : null;
        if (!text || !mid) return;
        const run = runDeed(root, ["reply", "--from", "dsh:" + session.id + ":" + mid], text, { DEED_OWNER: "dsh:" + session.id });
        if (run.code !== 0) note(root, "reply 失败 · " + clip(run.why || run.err || run.out, 200));
        return;
      }
    } catch (err) {
      try {
        const root = session?.header?.cwd;
        if (root) note(root, "原文钩子出错 · " + clip(err?.message ?? err, 200));
      } catch {}
    }
  });

  try {
    const hmr = ctx.get("hmr");
    pendingInfo = hmr
      ? "hmr=开 · base=" + String(hmr.baseDir ?? "?") + " · root=" + JSON.stringify(hmr.config?.root ?? null)
      : "hmr=没有这个服务";
  } catch (err) {
    pendingInfo = "hmr=读不到（" + String(err?.message ?? err).slice(0, 60) + "）";
  }

  // 重载了就留一行：这是"存盘即生效"唯一能被验证的痕迹。
  ctx.on("hmr/reload", () => {
    if (!lastRoot) return;
    try {
      fs.appendFileSync(logFile(lastRoot), new Date().toISOString() + "  适配器已热重载\n");
    } catch {}
  });

  // ---- 2. 惯例：每一轮开口时注入一次 ------------------------------------------------
  // 写在系统段里是"一直在"，挂在用户消息上是"每到一轮就问一次"——后者才会真的形成一道门。
  // 它只跟着人说的话触发：子代理（审查者）没有这一轮，所以不会被这条规则打扰。
  const askPoint = new Set(); // 这一轮已经问过没有：用户一开口就置位，注入之后清掉

  ctx.on("agent/pre-step", async (payload, next) => {
    const decision = await next();
    try {
      const session = payload?.agent?.session;
      const sid = session?.header?.id;
      const root = session?.header?.cwd;
      if (!sid || !root || !boundRoot(root)) return decision;
      if (!askPoint.has(sid)) return decision;
      if (payload?.step !== 1) return decision;
      // 提示机制被停用：不注入。状态从账本读。
      try {
        if (!enabledOf(fold(readEvents(root))).has("prompt")) return decision;
      } catch {
        return decision;
      }
      askPoint.delete(sid);
      const state = stateNow(root);
      // 整体计划只在边界出现：没有期、期刚结束、或者下一步明确是开期/补段。
      // 计划段进行中时不打扰，期内仍是原来的阶段判断。
      const boundary =
        state?.roadmap &&
        (!state.session || state.next?.what === "开期" || state.next?.what === "补下一计划段");
      let prompt = null;
      if (boundary) {
        prompt = deedPromptFor("roadmap-boundary", {
          zone: state.phase,
          goal: state.roadmap.goal ?? "（目标未写）",
          who: state.next?.who ?? "agent",
          what: state.next?.what ?? "看下一步",
          command: state.next?.command ?? "deed state",
        });
      } else {
        // 阶段决定注不注：讨论态不打扰（用户的话本身就是讨论），其余三态才把这一组问题递过去。
        const phase = state?.phase ?? phaseNow(root);
        if (phase === "discuss" || phase === "idle") return decision;
        prompt = deedPromptFor("interrupt", { zone: phase });
      }
      if (!prompt) return decision;
      const text = "<system-reminder>\n" + prompt.text + "\n</system-reminder>";
      return {
        ...decision,
        messages: [
          ...decision.messages,
          {
            role: "user",
            content: [{ type: "text", text }],
            source: { kind: "deed-reminder", form: "snapshot" },
            id: "deed-reminder-" + Date.now(),
          },
        ],
      };
    } catch (err) {
      try {
        const root = payload?.agent?.session?.header?.cwd;
        if (root) note(root, "惯例注入出错 · " + clip(err?.message ?? err, 160));
      } catch {}
      return decision;
    }
  }, { prepend: true });

  // 起子代理要用"精确的在线父级"：agent/created 那一刻抓到它，agent 走了就忘掉。
  ctx.on("agent/created", (agent) => {
    try {
      const id = agent?.session?.header?.id;
      if (id) live.set(id, agent);
      const root = agent?.session?.header?.cwd;
      if (root) note(root, "抓到 agent · " + String(id));
    } catch (err) {
      const root = agent?.session?.header?.cwd;
      if (root) note(root, "抓 agent 出错 · " + clip(err?.message ?? err, 160));
    }
  });


  const deliver = async (root, due) => {
    const subagents = ctx.get("subagents") ?? ctx.subagents ?? null;
    // 起子代理要「精确的在线父级」：先问 agent 注册表，再退回事件里抓到的那一个。
    // 不能只靠 agent/created——插件挂得比 agent 晚一步的时候就抓不到。
    const agents = ctx.get("agents");
    const sid = String(due.session ?? "");
    const agent = agents?.get?.(sid) ?? live.get(sid) ?? null;
    if (!subagents || !agent) {
      note(root, "没起审查者 · " + (subagents ? "没有在线 agent（" + sid + "）" : "宿主没有 subagents 服务"));
      return;
    }
    const key = handKey(due);
    loadHands(root);
    if (inflight.has(key)) return; // 同一份材料只起一次：并发问两次会起两个审查者
    // 这个工作区一次只判一件事：手上已经有别人在判（他的那一份还没被回答），就等它写结论。
    // 同时起好几个审查者，先是消息排队，接着就是"判 → 叫醒 → 再判"的轮子。
    // 已经回答过的那一份不算"在判"：那个审查者是空闲的，同一段的新一份还要发回给他。
    // 哪几份清单已经有结局：问 due 那一句（它从账本重放出来，宿主不必自己解账本）。
    const answered = due.settled ?? [];
    const busy = [...hands.entries()].filter(([, one]) => one.brief && !answered.includes(one.brief));
    if (busy.length > 0 && !busy.some(([old]) => old === key)) {
      note(root, "已经有人在判（" + busy.map(([old]) => old).join("、") + "） · 等它写结论 · 不再另起");
      return;
    }

    // 重载或重启之后内存里的那张表没了：先去父会话的子代理目录里找同名的那一个。
    // 找回来就接着给它发消息，而不是另起一个——同一份材料不该有两个读者。
    if (!hands.has(key) && typeof subagents.listChildren === "function") {
      try {
        const rows = await subagents.listChildren(sid, AbortSignal.timeout(5000));
        // 目录行在有的构建里 kind 是 null，但 label 与 id 稳定：按 label 认，不认 kind。
        const hit = rows.find((row) => row?.label === key && row?.id);
        if (hit?.id) {
          hands.set(key, { childId: hit.id });
          note(root, "找回了审查者 · " + String(hit.id).slice(0, 12) + " · " + key);
        }
      } catch (err) {
        note(root, "找审查者失败（照常新起） · " + clip(err?.message ?? err, 160));
      }
    }
    inflight.add(key);
    try {
      await deliverOnce(root, due, key, { subagents, agent });
    } finally {
      inflight.delete(key);
    }
  };

  const deliverOnce = async (root, due, key, { subagents, agent }) => {
    // 同一段的重审交给同一个人：他手上还留着上一份，第二份起只发增量。
    // due 只回答段：这里没有"换一双手"的分支。
    const known = hands.get(key);
    // 这一段已经出过几份清单：第二份起只发增量（角色包不再重发）。
    // 数盘上的清单文件（S02.20-<时刻>.md），不新造一条命令去问账本。
    const which = countBriefs(due);
    const { command, prefix } = deedInvocation(root, config);
    const text = promptFor(root, due, { deed: [command, ...prefix].join(" "), nth: which, redo: redoIds(due) });
    const prompt = [{ type: "text", text }];
    const signal = AbortSignal.timeout(REVIEW_TIMEOUT_MS);

    if (known && known.brief === due.brief) {
      // 这一份已经在他手上：再发一遍只是让他把同一段话再读一次。
      note(root, "这一份仍在审查者处 · " + String(due.segment));
      return;
    }
    if (known && typeof subagents.sendMessage === "function") {
      // 同一个人接着判新的一份：只发增量（角色包不再重发），并把这一份记在他名下。
      try {
        await subagents.sendMessage(agent, known.childId, prompt, { signal });
        hands.set(key, { ...known, brief: due.brief });
        saveHands(root);
        note(root, "重审交给 " + known.childId.slice(0, 12) + " · " + String(due.segment));
        return;
      } catch (err) {
        note(root, "重审没送到，另起一个 · " + clip(err?.message ?? err, 160));
        hands.delete(key);
        saveHands(root);
      }
    }

    const started = await spawnChild(subagents, agent, prompt, signal, key);
    hands.set(key, { childId: started.childId, brief: due.brief });
    saveHands(root);
    note(root, "起了审查者 · " + started.api + " · " + String(started.childId).slice(0, 12) + " · " + String(due.segment));
    started.result?.then?.(
      (result) => {
        note(root, "审查者收工 · " + clip(result?.stopReason ?? "?", 80));
        const now = hands.get(key);
        if (now && now.childId === started.childId) {
          hands.delete(key);
          saveHands(root);
        }
      },
      (err) => {
        note(root, "审查者出错 · " + clip(err?.message ?? err, 200));
        const now = hands.get(key);
        if (now && now.childId === started.childId) {
          hands.delete(key);
          saveHands(root);
        }
      },
    );
  };

  // worker：deed delegate --spawn 把一条或几条活的启动包写进 .deed/tmp/delegate/，这里只负责起人。
  // 请求是临时队列，不是账本事实；起成功就改名 .started，失败就留在原处等下一次。
  // worker 与协调者共用同一份档案：请求里带的是 session + worker + tasks，不是另一份会话。
  const checkWorkers = async (session) => {
    const root = session?.header?.cwd;
    if (!root || !boundRoot(root)) return;
    let files = [];
    try {
      files = fs.readdirSync(workerDir(root)).filter((name) => name.endsWith(".json"));
    } catch {
      return;
    }
    if (files.length === 0) return;
    const sid = session?.id;
    const subagents = ctx.get("subagents") ?? ctx.subagents ?? null;
    const agents = ctx.get("agents");
    const agent = agents?.get?.(sid) ?? live.get(sid) ?? null;
    if (!subagents || !agent) {
      note(root, "worker 队列在，但没有可用的 subagents/agent");
      return;
    }
    for (const name of files) {
      if (workerInflight.has(name)) continue;
      const file = path.join(workerDir(root), name);
      let request = null;
      try {
        request = JSON.parse(fs.readFileSync(file, "utf8"));
      } catch (err) {
        note(root, "worker 请求读不出 · " + name + " · " + clip(err?.message ?? err, 120));
        continue;
      }
      if (!request?.session || !request?.segment || !request?.worker || !Array.isArray(request?.tasks) || request.tasks.length === 0 || !request?.prompt) {
        note(root, "worker 请求缺 session/segment/worker/tasks/prompt · " + name);
        continue;
      }
      workerInflight.add(name);
      try {
        const key = "worker-" + request.session + "-" + request.segment + "-" + String(request.worker ?? String(request.id ?? name).slice(0, 8));
        const started = await spawnChild(subagents, agent, [{ type: "text", text: request.prompt }], AbortSignal.timeout(REVIEW_TIMEOUT_MS), key);
        fs.renameSync(file, file + ".started");
        note(root, "起了 worker · " + started.api + " · " + String(started.childId).slice(0, 12) + " · " + request.session + " · " + request.segment + " · " + request.worker + " · " + request.tasks.join("、"));
        started.result?.then?.(
          (result) => note(root, "worker 收工 · " + request.session + " · " + request.worker + " · " + clip(result?.stopReason ?? "?", 80)),
          (err) => note(root, "worker 出错 · " + request.session + " · " + request.worker + " · " + clip(err?.message ?? err, 200)),
        );
      } catch (err) {
        note(root, "起 worker 失败 · " + request.session + " · " + request.worker + " · " + clip(err?.message ?? err, 160));
      } finally {
        workerInflight.delete(name);
      }
    }
  };

  // hand：这一刻允不允许「替 agent 起一个审查者」。一轮开头只提醒（起与不起是 agent 的判断，D8），
  // 账本真的动过、清单确实出了门之后才起人——那一刻是 agent 敲完 deed review 的结果，不是它的猜测。
  const checkDue = async (session, { hand = true } = {}) => {
    const root = session?.header?.cwd;
    if (!root || !boundRoot(root)) return;
    // 审查被停用：不查、也不起人。停用状态从账本读，不读磁盘投影。
    try {
      if (!enabledOf(fold(readEvents(root))).has("review")) return;
    } catch {
      return;
    }
    note(root, "问 due · " + (session?.id ?? "?"));
    // 并发问两次不会起两个审查者：inflight 与「这一份还在他手上」两道都在 deliver 里。

    try {
      let asked = await runDeedAsync(root, ["review", "--due"]);
      if (asked.code !== 0) {
        note(root, "问 due 失败 · " + clip(asked.err || asked.out, 200));
        return;
      }
      let due = null;
      try {
        due = JSON.parse(asked.out.split("\n").pop());
      } catch {
        // 读不出来就说出来：安静地跳过，看起来和"还没到时候"一模一样。
        note(root, "due 读不出来 · " + clip(asked.out || "(空)", 120));
        return;
      }
      note(root, "该谁 · " + (due ? String(due.needs ?? due.kind) + " · " + String(due.segment ?? due.kind) : "空"));
      if (!due || due.kind === null) return;
      due.session = session.id;
      if (due.needs === "brief") {
        // 第 42 版起出清单是 agent 的判断（人按不再是唯一入口）：钩子只说出来，
        // 由这一步的 agent 自己敲 deed review --segment；拿不准时它会来问人。
        note(root, "该出清单了 · " + String(due.segment ?? due.kind) + " · deed review --segment " + String(due.segment));
        return;
      }
      if (!hand) {
        // 手上有一份清单没人读：一轮开头只说这一句，不替 agent 起人。
        note(root, "清单已发出，等待结论 · " + String(due.segment ?? due.kind) + " · " + String(due.brief ?? ""));
        return;
      }
      await deliver(root, due);
    } catch (err) {
      note(root, "审查钩子出错 · " + clip(err?.message ?? err, 200));
    }
  };

  // 结论落下之后回到作者那一步：账本尾巴上出现结论 → 在作者那个会话里开一轮。
  // 子代理的完成通知回的是它自己的父会话，主会话这边收不到，所以盯账本。
  // 盯的是文件变化本身：账本一动就 tick 一次，不靠定时器轮询"有没有动"。
  const watchers = new Map(); // 会话 id → { watermark, reviewAt, close }

  const watch = (session) => {
    const id = session?.id;
    const root = session?.header?.cwd;
    if (!id || !root || !boundRoot(root)) return;
    if (watchers.has(id)) return;
    const state = { watermark: null, since: new Date().toISOString(), reviewAt: null, busy: false };
    const dirs = [path.join(root, ".deed", "ledger"), path.join(root, ".deed", "ledger", "global")];
    let pending = null;
    const tick = () => {
      if (state.busy) return;
      state.busy = true;
      void (async () => {
        const agents = ctx.get("agents");
        const agent = agents?.get?.(id) ?? live.get(id) ?? null;
        try {
          await pollVerdicts({ root, agent, state, log: (line) => note(root, line) });
        } catch (err) {
          note(root, "盯结论出错 · " + clip(err?.message ?? err, 160));
        }
        try {
          const fresh = readSince(root, state.reviewAt).events;
          if (fresh.length > 0) {
            state.reviewAt = fresh.at(-1)?.at ?? state.reviewAt;
            const active = MECHANISMS.filter((one) => enabledOf(fold(readEvents(root))).has(one.id));
            if (mechanismsFor(fresh, active).some((one) => one.id === "review")) {
              checkDue(session).catch((err) => note(root, "问 due 出错 · " + clip(err?.message ?? err, 160)));
            }
          }
        } finally {
          state.busy = false;
        }
      })();
    };
    const schedule = () => {
      if (pending) return;
      pending = setTimeout(() => {
        pending = null;
        tick();
      }, 80);
    };
    const handles = [];
    for (const dir of dirs) {
      try {
        handles.push(fs.watch(dir, { persistent: false }, schedule));
      } catch {
        // 目录还没建：第一次写入会把它建出来，下一次事件再挂。
      }
    }
    const fallback = setInterval(tick, 60_000);
    fallback.unref?.();
    state.close = () => {
      clearInterval(fallback);
      for (const handle of handles) {
        try {
          handle.close();
        } catch {}
      }
      if (pending) clearTimeout(pending);
    };
    watchers.set(id, state);
    tick();
  };

  const stopWatch = (id) => {
    const state = watchers.get(id);
    if (!state) return;
    state.close?.();
    watchers.delete(id);
  };
  ctx.effect(() => () => {
    for (const id of [...watchers.keys()]) stopWatch(id);
  });
}

