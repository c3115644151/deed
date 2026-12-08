/**
 * deed 的 DSH 适配器：把客户端里真实发生的事交回工作区的账本。
 *
 * 它只做三件机械的事，一个判断都不做：
 *   1. 原文——人说的话由这个钩子交给 `deed say`，agent 不必转述；同一个消息号只交一次。
 *   2. 惯例——每个模型步骤都看着一段环境规则（系统提示词段，不是冒充用户说的话）：
 *      原文已由钩子交来、进展写进交付或结论、下一步是签收就当面问一句。
 *   3. 审查——两个时候各问一句 `deed review --due`：一轮开头，以及账本动过之后的那次节拍
 *      （作者交完最后一条就再没有"下一轮开头"，只靠轮次开头会让该审的那一步一直挂着）。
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
import { scratchRoot } from "../../lib/tmp.mjs";
import { pollVerdicts } from "./verdicts.mjs";
import { countBriefs, handKey, promptFor, redoIds } from "./prompt.mjs";
import { spawnChild } from "./spawn.mjs";

export const name = "deed-dsh";
export const inject = ["sessions"];

// 每一轮开始前递到眼前的一句：不是常驻系统段，而是跟着"用户这一轮开口"发生的一次询问。
// 这样每一轮都经过一次"这轮有没有值得留下的判断"，而不是靠 agent 自己想起来。
const CONVENTION = [
  "<system-reminder>",
  "deed · 这一轮开始前的一句（环境规则，不是用户说的话）：",
  "1. 原文已经由钩子交来（你和用户两边都记了），不要转述谁说了什么。",
  "2. 你的进展写进交付记录（deed submit）或结论（deed review），不记成轮次。",
  '3. 下一步写着 user·签收时，请当事人打开面板（deed panel）自己按。只有当事人明确让你代签，才用 deed sign --force --words "他的原话" --yes；他没有这么说就不签。',
  "</system-reminder>",
].join("\n");

// 非讨论阶段才注这一段：讨论里用户说的话本来就是讨论本身，再加一句提醒只是噪音。
// 打断发生时（执行/验收/归档），只问三件跟"这句话是什么"有关的事——不要求 agent 记得状态机，
// 它只要在被打断的那一刻判断这句话属于哪一种，状态自己跟着事实走。
const IN_WORK = [
  "<system-reminder>",
  "deed · 用户在你干活的时候插了一句（环境规则，不是用户说的话）：",
  "1. 原文已经由钩子交来（两边都记了），不要转述谁说了什么。",
  "2. 先判这句话是哪一种，再动手：改了目标 → deed goal \"那句话\"（阶段自己退回讨论）；是这一期之外的新活 → deed memo \"…\" 或清单里「下一段：」；是验收意见 → 写进结论文件，或者等签收。",
  "3. 你的进展写进交付记录（deed submit）或结论（deed review），不记成轮次。",
  "</system-reminder>",
].join("\n");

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

  // 阶段读数：deed state --json 的口径（adapter 不去解人类文案）。一轮只问一次，
  // 存在会话 id 上；turn/start 时清掉，下一轮重新问。
  // 它跟别的命令一样关掉面板：读一个数是读，不是"现在就要用页面"——钩子把面板拉起来，
  // 一轮一条，那台机器上就多出一串没人开过的页面。
  const phaseCache = new Map();
  const phaseNow = (root) => {
    if (phaseCache.has(root)) return phaseCache.get(root);
    let phase = null;
    try {
      const { command, prefix } = deedInvocation(root, config);
      const run = launchSync(command, [...prefix, "state", "--json"], {
        cwd: root,
        encoding: "utf8",
        env: { ...process.env, DEED_NO_PANEL: "1" },
        timeout: 10000,
      });
      if (run.status === 0) phase = JSON.parse(run.stdout)?.phase ?? null;
    } catch {
      phase = null;
    }
    phaseCache.set(root, phase);
    return phase;
  };

  // 主人由客户端这一侧给：它已经知道自己是哪个会话，不必让 agent 自述名字（D67）。
  const runDeed = (root, args, input, extraEnv) => {
    const { command, prefix } = deedInvocation(root, config);
    const run = launchSync(command, [...prefix, ...args], {
      cwd: root,
      encoding: "utf8",
      env: { ...process.env, DEED_NO_PANEL: "1", ...(extraEnv ?? {}) },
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
  // 面板：从宿主进程起，不从一条命令的作业里起。
  //
  // 为什么这一步必须在这里：面板是 detached 的，但它原来是某条 deed 命令同时拉起来的，
  // 而那条命令跑在某一轮的执行作业里——作业一收，面板跟着收。DSH 一重启，页面就断，
  // 而且不会自己回来（要等你下一条命令）。从这里起，它的父是宿主进程；DSH 重启之后
  // 第一个钩子事件会再问一句「面板在不在」，不在就把它拉回来。
  //
  // 为什么不做成进程内监听：deed 的板面是一个独立进程，不是账本里的一件事（lib/panel.mjs
  // 第一句）。塞进宿主进程要付三样代价：ROOT 只能靠显式传入（process.cwd() 这时是宿主目录）、
  // 宿主一崩面板同崩、HMR 重载时还要自己保证 listen 幂等。而共享进程换来的只是「早几秒」。
  let panelAskAt = 0;
  // 宿主重启时手上一个工作区都不知道：事件还没来。所以把上一次见过的 root 记在系统临时目录
  // 里（按机器分，不按工作区分），启动那一刻据此问一句「面板在不在」——不必等你说第一句话。
  const lastRootFile = path.join(scratchRoot("build"), "deed-last-root.txt");
  const rememberRoot = (root) => {
    try {
      fs.mkdirSync(path.dirname(lastRootFile), { recursive: true });
      fs.writeFileSync(lastRootFile, root, "utf8");
    } catch {
      // 记不住就算了：下一次事件会把它补上。
    }
  };
  const ensurePanelSoon = (root) => {
    // 与命令面同一条规矩：页面只有显式要的时候才起（DEED_PANEL=1），关的开关一票否决。
    if (process.env.DEED_NO_PANEL === "1" || process.env.DEED_PANEL !== "1") return;
    rememberRoot(root);
    const now = Date.now();
    // 五分钟一次就够了：面板自己在没人看时 30 分钟才退场；它真要是不在了，最晚五分钟回来。
    // 每次问都要起一个 node（~100ms），一分钟一次只是在给自己的日志刷屏。
    if (now - panelAskAt < 300_000) return;
    panelAskAt = now;
    try {
      const { command, prefix } = deedInvocation(root, config);
      // DEED_NO_PANEL 要摘掉：这条命令的整个意思就是「把面板拉起来」。
      const child = launch(command, [...prefix, "panel"], {
        cwd: root,
        detached: true,
        stdio: "ignore",
        windowsHide: true,
        env: { ...process.env, DEED_NO_PANEL: "" },
      });
      child.on("error", (error) => note(root, "起面板失败 · " + clip(error?.message ?? error, 160)));
      child.unref();
    } catch (err) {
      note(root, "起面板失败 · " + clip(err?.message ?? err, 160));
    }
  };

  const runDeedAsync = (root, args, input) =>
    new Promise((resolve) => {
      const { command, prefix } = deedInvocation(root, config);
      const child = launch(command, [...prefix, ...args], {
        cwd: root,
        env: { ...process.env, DEED_NO_PANEL: "1" },
      });
      let out = "";
      let err = "";
      const timer = setTimeout(() => child.kill(), 30_000);
      child.stdout.on("data", (chunk) => (out += chunk));
      child.stderr.on("data", (chunk) => (err += chunk));
      child.on("error", (error) => {
        clearTimeout(timer);
        resolve({ code: 1, out, err, why: String(error?.message ?? error) });
      });
      child.on("close", (code) => {
        clearTimeout(timer);
        resolve({ code, out: String(out).trim(), err: String(err).trim(), why: "" });
      });
      if (input !== undefined) child.stdin.end(input);
    });

  // 宿主刚起来：事件还没来，先把上一次那个工作区的面板问一句。
  // 面板自己活着就立刻返回（它只问「在不在」），不活就起一个——DSH 重启之后页面自己回来，
  // 不必等谁先开口。
  try {
    const remembered = fs.readFileSync(lastRootFile, "utf8").trim();
    if (remembered && boundRoot(remembered)) ensurePanelSoon(remembered);
  } catch {
    // 第一次装：还没有记下来的 root。
  }

  // ---- 1. 原文 ------------------------------------------------------------------
  // 人说的话由钩子交来：话仍是人说的，只是通道写着 hook。同一个消息号交过就不再交。
  ctx.on("session/event", (session, event) => {
    try {
      const root = session?.header?.cwd;
      if (!root || !boundRoot(root)) return;
      ensurePanelSoon(root);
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
        if (!sub) phaseCache.clear();
        // 上一轮排着的那条已经送到：清掉记号，下一批结论才轮得到排队。
        const row = watchers.get(session?.id);
        if (row) row.queued = false;
        checkDue(session, { hand: false }).catch((err) => note(root, "审查钩子异步出错 · " + clip(err?.message ?? err, 200)));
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
      askPoint.delete(sid);
      // 阶段决定注不注：讨论态不打扰（用户的话本身就是讨论），其余三态才把这一组问题递过去。
      const phase = phaseNow(root);
      if (phase === "discuss" || phase === "idle") return decision;
      const text = IN_WORK;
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

  // hand：这一刻允不允许「替 agent 起一个审查者」。一轮开头只提醒（起与不起是 agent 的判断，D8），
  // 账本真的动过、清单确实出了门之后才起人——那一刻是 agent 敲完 deed review 的结果，不是它的猜测。
  const checkDue = async (session, { hand = true } = {}) => {
    const root = session?.header?.cwd;
    if (!root || !boundRoot(root)) return;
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
  // 账本动没动：一次 readdir + stat，够便宜，也够准（只在写入之后变）。
  // 账本现在分两本（全局按月 + 一档一本）：两本都要算进去，清单出门与结论落地都落在档案那本里。
  const ledgerStamp = (root) => {
    try {
      const base = path.join(root, ".deed", "ledger");
      let last = "";
      let size = 0;
      const dirs = [base, path.join(base, "global")];
      for (const dir of dirs) {
        let names = [];
        try {
          names = fs.readdirSync(dir).filter((name) => name.endsWith(".jsonl"));
        } catch {
          continue;
        }
        for (const name of names) {
          const st = fs.statSync(path.join(dir, name));
          size += st.size;
          last = name;
        }
      }
      return last + ":" + size;
    } catch {
      return null;
    }
  };

  const watchers = new Map(); // 会话 id → { watermark }

  const watch = (session) => {
    const id = session?.id;
    const root = session?.header?.cwd;
    if (!id || !root || !boundRoot(root)) return;
    if (watchers.has(id)) return;
    // 这条线从此刻起算：之后再写的行才算"新"，之前的一律不重播。
    const state = { watermark: null, since: new Date().toISOString() };
    watchers.set(id, state);
    const timer = setInterval(() => {
      void (async () => {
        const agents = ctx.get("agents");
        const agent = agents?.get?.(id) ?? live.get(id) ?? null;
        try {
          await pollVerdicts({ root, agent, state, log: (line) => note(root, line) });
        } catch (err) {
          note(root, "盯结论出错 · " + clip(err?.message ?? err, 160));
        }
        // 出清单不能只等人开口：作者交完最后一条之后就再没有"下一轮开头"了，
        // 该审的那一步会一直挂在原地，而人和作者都以为它在跑。所以这里跟同一个节拍问一次——
        // 但只在账本动过之后问：没动过就没有答案会变，白起一个 node 进程不值。
        const stamp = ledgerStamp(root);
        if (stamp !== null && stamp !== state.ledger) {
          state.ledger = stamp;
          checkDue(session).catch((err) => note(root, "问 due 出错 · " + clip(err?.message ?? err, 160)));
        }
      })();
    }, 4000);
    timer.unref?.();
    pollTimers.set(id, timer);
  };

  const pollTimers = new Map();
  const stopWatch = (id) => {
    const timer = pollTimers.get(id);
    if (timer) clearInterval(timer);
    pollTimers.delete(id);
    watchers.delete(id);
  };
  ctx.effect(() => () => {
    for (const id of [...pollTimers.keys()]) stopWatch(id);
  });

}

