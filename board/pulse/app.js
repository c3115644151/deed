/* 脉冲仪表 v2 — 一个屏幕一个问题。账本是唯一事实源，这里只做投影。 */
(function () {
  "use strict";
  const D = window.DEED;
  // 页面自己的地址：静态件在 <面板>/pulse/ 下，而闸与事件在面板根上（hub 里是 /p/<id>/）。
  const ASSET = location.pathname.replace(/\/?$/u, "/");
  const SITE = ASSET.replace(/pulse\/$/u, "");
  const ZONE = D.zone + " " + D.zoneOffset;
  const reduced = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const THEMES = [["ice", "纸白", "白面 · 墨青"], ["night", "夜墨", "深墨 · 冷光"]];
  const themeNow = () => document.documentElement.getAttribute("data-theme") || "ice";

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const attr = (s) => esc(s).replace(/'/g, "&#39;");
  const fmt = (iso) => {
    if (!iso) return "--";
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso);
    return m ? m[2] + "-" + m[3] + " " + m[4] + ":" + m[5] : iso;
  };
const fmtFull = (iso) => (iso ? String(iso).replace("T", " ").replace(/(\+\d{2}:\d{2})$/, " $1") : "--");
// 一句话压成一行：讨论里最近一句、目标句在窄栏里都只留得住这么长。
const shorten = (s, n) => {
  const t = String(s == null ? "" : s).replace(/\s+/gu, " ").trim();
  return t.length > n ? t.slice(0, n) + "…" : t;
};
  const hours = (iso) => {
    const a = Date.parse(iso), b = Date.parse(D.generatedAt);
    return isNaN(a) || isNaN(b) ? 0 : (b - a) / 3.6e6;
  };
  const since = (iso) => {
    const h = hours(iso);
    return h < 1 ? Math.max(1, Math.round(h * 60)) + "m" : h < 48 ? Math.round(h) + "h" : Math.round(h / 24) + "d";
  };

  /* 形态 + 文字 + 三种颜色。红只给需要人、阻塞、冲突。 */
  const ST = {
    todo: { l: "未做", m: "todo", t: "idle" },
    claimed: { l: "已领取", m: "claim", t: "cyan" },
    delivered: { l: "已交付", m: "deliver", t: "bone" },
    accepted: { l: "已判", m: "accept", t: "bone" },
    deferred: { l: "延后", m: "defer", t: "idle" },
    dropped: { l: "放弃", m: "drop", t: "idle" },
    queued: { l: "排队", m: "queue", t: "idle" },
    receiving: { l: "接收交付", m: "receive", t: "cyan" },
    reviewing: { l: "正在审查", m: "scan", t: "cyan" },
    closed: { l: "已关闭", m: "closed", t: "bone" },
    active: { l: "活跃", m: "active", t: "cyan" },
    pending: { l: "待签收", m: "pending", t: "red" },
    archived: { l: "已归档", m: "seal", t: "bone" },
    missing: { l: "目录不在", m: "crack", t: "red" },
    running: { l: "进行中", m: "active", t: "cyan" },
    pass: { l: "通过", m: "accept", t: "bone" },
    fail: { l: "不通过", m: "drop", t: "red" },
    skip: { l: "跳过", m: "skip", t: "idle" },
    brief: { l: "清单已发出", m: "scan", t: "cyan" },
    voided: { l: "作废", m: "void", t: "red" },
    stale: { l: "结论过期", m: "stale", t: "red" },
    met: { l: "达成", m: "accept", t: "cyan" },
    missed: { l: "没达成", m: "drop", t: "red" },
    unclear: { l: "看不出", m: "unclear", t: "idle" },
    none: { l: "没有审查", m: "unclear", t: "idle" },
    conflict: { l: "路径冲突", m: "conflict", t: "red" },
    idle: { l: "空闲", m: "queue", t: "idle" },
    broken: { l: "账本读不动", m: "crack", t: "red" }
  };
  const MARKS = {
    todo: '<rect x="2.5" y="2.5" width="7" height="7" rx=".6" stroke-dasharray="1.6 1.6"/>',
    claim: '<path d="M2.5 2.5v7M1.5 2.5h2M1.5 9.5h2M9.5 2.5v7M8.5 2.5h2M8.5 9.5h2"/>',
    deliver: '<circle cx="6" cy="6" r="1.5" fill="currentColor"/><circle cx="6" cy="6" r="4.3"/>',
    accept: '<rect x="2.5" y="2.5" width="7" height="7" rx=".6"/><path d="M4.2 6.2l1.3 1.4 2.4-2.9"/>',
    defer: '<rect x="2.5" y="2.5" width="7" height="7" rx=".6" stroke-dasharray="2 1.4"/><path d="M2.5 6h4.4"/>',
    drop: '<rect x="2.5" y="2.5" width="7" height="7" rx=".6"/><path d="M3.4 8.6l5.2-5.2"/>',
    queue: '<rect x="2" y="2.5" width="8" height="7" rx="3.5" stroke-dasharray="1.4 1.5"/>',
    receive: '<path d="M9.6 4.2a4.2 4.2 0 1 0 .4 3.4"/><path d="M2 5.4h4.4"/>',
    scan: '<rect x="2" y="3" width="8" height="6" rx=".5"/><path d="M2 6h8"/>',
    closed: '<circle cx="6" cy="6" r="4.3"/><path d="M3.9 6.1l1.5 1.5 2.6-3.1"/>',
    active: '<circle cx="6" cy="6" r="1.5" fill="currentColor"/><path d="M6 1.3v1.6M6 9.1v1.6M1.3 6h1.6M9.1 6h1.6"/>',
    pending: '<circle cx="6" cy="6" r="4.3"/><path d="M6 3.4V6l2 1.1"/>',
    seal: '<path d="M6 1.4l4 2.3v4.6l-4 2.3-4-2.3V3.7z"/><path d="M4.2 6l1.2 1.2 2.4-2.6"/>',
    crack: '<path d="M1.6 1.6h8.8v8.8H1.6z" stroke-dasharray="1.2 1.6"/><path d="M1.6 6.4l2.6-1.1-1 2.5 3.1-1.4-1 2.6 3-1.6"/>',
    skip: '<rect x="2.4" y="2.4" width="7.2" height="7.2" rx=".6"/><path d="M4 6h3.4M6 4.4L7.6 6 6 7.6"/>',
    void: '<path d="M2.6 2.6l6.8 6.8M9.4 2.6l-6.8 6.8"/>',
    stale: '<circle cx="6" cy="6" r="4.3"/><path d="M6 3.6V6l1.9 1.2"/>',
    unclear: '<circle cx="6" cy="6" r="4.2" stroke-dasharray="2 2"/>',
    conflict: '<rect x="1.6" y="3.4" width="6" height="6" rx=".5"/><rect x="4.4" y="1.6" width="6" height="6" rx=".5"/>'
  };
  const mk = (kind, cls) => '<svg class="mk ' + (cls || "") + '" viewBox="0 0 12 12" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="square">' + (MARKS[kind] || MARKS.todo) + "</svg>";
  const tag = (kind) => {
    const s = ST[kind] || ST.todo;
    return '<span class="st st--' + s.t + '">' + mk(s.m) + '<span class="st__l">' + esc(s.l) + "</span></span>";
  };
  const tagX = (kind, extra) => tag(kind) + '<span class="st__x">' + esc(extra) + "</span>";

  const proj = (id) => D.projects.find((p) => p.id === id) || null;
  const dos = (p, id) => (p && p.dossiers.find((d) => d.id === id)) || null;
  const seg = (d, id) => (d && d.segments.find((s) => s.id === id)) || null;
  const tsk = (s, id) => (s && s.tasks.find((t) => t.id === id)) || null;
  const rev = (d, id) => (d && d.reviews.find((r) => r.id === id)) || null;

  const counts = (s) => {
    const c = { todo: 0, claimed: 0, delivered: 0, accepted: 0, deferred: 0, dropped: 0 };
    (s.tasks || []).forEach((t) => { if (c[t.status] != null) c[t.status]++; });
    return c;
  };
  const countText = (s) => {
    const c = counts(s);
    const bits = [c.todo && "未做 " + c.todo, c.claimed && "已领 " + c.claimed, c.delivered && "已交 " + c.delivered, c.accepted && "已判 " + c.accepted, c.deferred && "延后 " + c.deferred, c.dropped && "放弃 " + c.dropped].filter(Boolean);
    return bits.length ? bits.join(" · ") : "没有条目";
  };
  const eventsOf = (p) => p.events || [];
  const eventsFor = (p, prefix) => eventsOf(p).filter((e) => e.route && e.route.indexOf(prefix) === 0);
  const lastEvent = (p, prefix) => { const l = eventsFor(p, prefix); return l.length ? l[l.length - 1] : null; };

  const pUrl = (p) => "#/p/" + p.id;
  const dUrl = (p, d) => pUrl(p) + "/s/" + d.id;
  const sUrl = (p, d, s) => dUrl(p, d) + "/seg/" + s.id;
  const tUrl = (p, d, s, t) => sUrl(p, d, s) + "/t/" + t.id;
  const rUrl = (p, d, r) => dUrl(p, d) + "/review/" + r.id;

  function overlap(a, b) {
    const n = (x) => x.replace(/\/\*\*$/, "").replace(/\/+$/, "");
    return a.some((x) => b.some((y) => { const nx = n(x), ny = n(y); return nx === ny || nx.indexOf(ny + "/") === 0 || ny.indexOf(nx + "/") === 0; }));
  }
  function claimConflicts(p) {
    const out = [];
    p.claims.forEach((a, i) => p.claims.forEach((b, j) => { if (j > i && a.worker !== b.worker && overlap(a.paths, b.paths)) out.push([a, b]); }));
    return out;
  }

  /* 档案“现在缺什么”：只收挡路的，按严重度排；其余指向签收页。 */
  function gapsOf(p, d) {
    const out = [];
    const conflicts = claimConflicts(p);
    d.segments.forEach((s) => {
      if (s.status === "closed") return;
      const sr = sUrl(p, d, s);
      if (s.status === "queued") out.push({ k: "wait", text: s.id + " 排队，还没轮到", sub: (s.gap || [])[0] || "等前面一段关闭", route: sr });
      if (s.status === "reviewing") {
        const r = rev(d, s.review);
        out.push({ k: "block", text: s.id + " 已送审，尚无结论", sub: r ? r.by + " · " + since(r.at) + " · 审查者正在读" : "", route: r ? rUrl(p, d, r) : sr });
      }
      s.tasks.forEach((t) => {
        const tr = tUrl(p, d, s, t);
        if (t.returned && t.status === "delivered") out.push({ k: "block", text: t.id + " 审查退回，尚未重交", sub: t.title, route: tr });
        else if (t.status === "claimed" && hours(t.claim.at) >= 12) out.push({ k: "block", text: t.id + " 已领取 " + since(t.claim.at) + "，未交付", sub: t.claim.worker + " · " + t.claim.paths.join(" "), route: tr });
      });
      conflicts.forEach((c) => {
        if ((c[0].seg === s.id || c[1].seg === s.id) && !out.some((g) => g.text.indexOf(c[0].task) >= 0)) {
          out.push({ k: "block", text: c[0].task + " 与 " + c[1].task + " 同时领取同一条路径", sub: c[0].worker + " / " + c[1].worker + " · 写侧不会替你挑", route: pUrl(p) + "/claims" });
        }
      });
    });
    (d.reviews || []).forEach((r) => { if (r.stale) out.push({ k: "block", text: r.seg + " 的审查结论已过期", sub: "旧结论针对更早的字节，需要重审", route: rUrl(p, d, r) }); });
    return out;
  }

  // 签收这一格只印服务端算好的那份闸（core/policy/gates 的 sign）：
  // 页面不再自己数一遍缺口，两处数就会走散。没有拿到答案就明说，不当作可行。
  function signState(p, d) {
    if (d.gate) return d.gate;
    return { open: false, blockers: [{ seg: null, text: "这一页没有拿到闸的答案：刷新再看", route: dUrl(p, d) + "/sign" }] };
  }
  const awaiting = (p) => p.dossiers.find((x) => x.state === "pending") || null;

  /* ---------- 机架头 ---------- */
  function trail(r) {
    const p = r.project, d = r.dossier, sg = r.segment;
    const bits = [["#/", "所有项目"]];
    if (p) bits.push([pUrl(p), p.id + " " + p.name]);
    if (d) bits.push([dUrl(p, d), d.id + " " + d.name]);
    if (sg) bits.push([sUrl(p, d, sg), sg.id]);
    if (r.task) bits.push([null, r.task.id]);
    if (r.review) bits.push([null, r.review.id]);
    if (r.name === "sign") bits.push([null, "签收"]);
    if (r.name === "shelf") bits.push([null, "全部档案"]);
    if (r.name === "ledger") bits.push([null, "账本"]);
    if (r.name === "claims") bits.push([null, "领取"]);
    return '<nav class="trail" aria-label="位置">' + bits.map((b) => b[0] ? '<a href="' + b[0] + '">' + esc(b[1]) + "</a>" : "<span>" + esc(b[1]) + "</span>").join('<i aria-hidden="true">›</i>') + "</nav>";
  }

  function readLine(r) {
    if (r.name === "hub") { const n = D.projects.filter((p) => (p.dossiers || []).some((d) => d.state === "pending")).length; return n ? n + " 个项目待签收" : "没有项目待签收"; }
    if (r.name === "project") {
      const p = r.project;
      if (!p.phases) return "目录不在 · 账本读不到";
      const ph = p.phases.find((x) => x.id === p.activePhase) || {};
      const nx = p.phases.find((x) => x.state === "todo") || {};
      return (ph.id || "") + " 进行中" + (nx.id ? " · 下一段 " + nx.id : "");
    }
    if (r.name === "dossier") return r.dossier.next ? r.dossier.next.text : "已归档";
    if (r.name === "segment") return r.segment.status === "closed" ? "已关闭" : "下一步：" + (r.segment.reviewPending ? "等 " + r.segment.review + " 结论" : "发清单或催领取");
    if (r.name === "task") return r.task.next ? r.task.next.text : "";
    if (r.name === "ledger") return r.project.ledger ? r.project.ledger.replayed + "/" + r.project.ledger.lines + " 行可重放" : "账本读不到";
    if (r.name === "claims") return claimConflicts(r.project).length + " 处路径冲突";
    return "";
  }

  function hud(r) {
    const host = r.project || D.projects.find((p) => p.ledger && awaiting(p)) || null;
    const aw = host ? awaiting(host) : null;
    const showAsk = aw && !(r.dossier && r.dossier.id === aw.id);
    return '<header class="hud">' +
      '<a class="brand" href="#/"><span class="brand__p" aria-hidden="true"></span>DEED<i>PULSE</i></a>' +
      trail(r) +
      '<span class="hud__read mono">' + esc(readLine(r)) + "</span>" +
      themeMenu() +
      (showAsk ? '<a class="hud__ask" href="' + dUrl(host, aw) + '/sign">' + esc(aw.id) + " 待签收</a>" : "") +
      '<button type="button" class="hud__find" data-act="search" aria-label="搜索（按斜杠）"><b>/</b>搜索</button>' +
      "</header>";
  }

  function themeMenu() {
    const cur = themeNow();
    return '<div class="theme"><button type="button" class="theme__btn" data-act="theme" aria-haspopup="menu" aria-expanded="false">' +
      '<span class="sw sw--' + cur + '" aria-hidden="true"></span>主题<span class="theme__cur">' +
      esc((THEMES.find((t) => t[0] === cur) || THEMES[0])[1]) + "</span></button>" +
      '<div class="theme__menu" role="menu" hidden><div class="theme__hd" role="presentation">选择皮肤 · 2 种</div>' + THEMES.map(([id, label]) =>
        '<button type="button" class="theme__opt" role="menuitemradio" aria-checked="' + (id === cur) + '" data-theme-set="' + id + '">' +
        '<span class="sw sw--' + id + '" aria-hidden="true"></span><span class="theme__nm">' + label + '</span><span class="theme__hint">' + (THEMES.find((t) => t[0] === id) || ["", "", ""])[2] + '</span></button>').join("") +
      "</div></div>";
  }

  function applyTheme(id) {
    document.documentElement.setAttribute("data-theme", id);
    try { localStorage.setItem("pulse-theme", id); } catch (e) {}
    try {
      const u = new URL(location.href);
      if (u.searchParams.get("theme")) { u.searchParams.delete("theme"); history.replaceState(null, "", u.pathname + u.search + u.hash); }
    } catch (e) {}
    const name = (THEMES.find((t) => t[0] === id) || THEMES[0])[1];
    document.querySelectorAll(".theme__cur").forEach((e) => { e.textContent = name; });
    document.querySelectorAll(".theme__btn .sw").forEach((e) => { e.className = "sw sw--" + id; });
    document.querySelectorAll("[data-theme-set]").forEach((e) => {
      e.setAttribute("aria-checked", String(e.getAttribute("data-theme-set") === id));
    });
    closeTheme();
    toast("主题 · " + name);
  }
  function closeTheme() {
    document.querySelectorAll(".theme__menu").forEach((m) => { m.hidden = true; });
    document.querySelectorAll('[data-act="theme"]').forEach((b) => { b.setAttribute("aria-expanded", "false"); });
  }

  function rail(r) {
    const p = r.project;
    const list = p && p.ledger ? eventsOf(p).slice(-11) : [];
    const active = list.filter((e) => e.route === r.path).pop();
    const ticks = list.map((e) => {
      const k = e.k;
      const t = k.indexOf("sign") === 0 ? "seal" : k.indexOf("review") === 0 ? "review" : k.indexOf("task.claim") === 0 || k.indexOf("task.release") === 0 ? "claim" : k.indexOf("task.done") === 0 ? "deliver" : "note";
      return '<a class="tick tick--' + t + (e === active ? " on" : "") + '" href="' + e.route + '" title="' + attr(fmt(e.at) + " · " + e.k) + '" aria-label="' + attr(fmt(e.at) + " " + e.k + " " + e.act) + '"><span class="tick__b"></span></a>';
    }).join("");
    return '<aside class="rail" aria-label="账本轨道"><span class="rail__k mono">L</span><div class="rail__line" aria-hidden="true"></div><div class="rail__ticks">' + (ticks || '<span class="rail__none mono">·</span>') + '</div><a class="rail__foot mono" href="' + (p && p.ledger ? pUrl(p) + "/ledger" : "#/") + '">' + (p && p.ledger ? p.events.length : 0) + "</a></aside>";
  }

  /* ---------- 几何 ---------- */
  const polar = (cx, cy, r, deg) => {
    const a = (deg * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  function arcD(cx, cy, r, a0, a1) {
    const [x0, y0] = polar(cx, cy, r, a0), [x1, y1] = polar(cx, cy, r, a1);
    const large = a1 - a0 > 180 ? 1 : 0;
    return "M" + x0.toFixed(2) + " " + y0.toFixed(2) + " A" + r + " " + r + " 0 " + large + " 1 " + x1.toFixed(2) + " " + y1.toFixed(2);
  }
  function ringOfDossiers(p, size) {
    const cx = size / 2, cy = size / 2, r = size * 0.34, sw = size * 0.022;
    const n = p.dossiers.length || 1, gap = 12, span = (300 - gap * n) / n;
    let a = 0;
    const arcs = p.dossiers.map((d) => {
      const a0 = a, a1 = a + span; a += span + gap;
      const cls = d.state === "archived" ? "bone" : d.state === "pending" ? "signal" : "signal";
      return '<path class="pring__a pring__a--' + cls + '" d="' + arcD(cx, cy, r, a0, a1) + '" stroke-width="' + sw + '"/>';
    }).join("");
    const notch = p.dossiers.filter((d) => d.state === "pending").map((d) => {
      const i = p.dossiers.indexOf(d);
      const mid = i * (span + gap) + span / 2;
      const [x, y] = polar(cx, cy, r + size * 0.04, mid);
      return '<circle class="pring__n" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (size * 0.012).toFixed(1) + '"/>';
    }).join("");
    const tips = p.dossiers.map((d, i) => {
      const mid = i * (span + gap) + span / 2;
      const [x, y] = polar(cx, cy, r, mid);
      return '<circle class="pring__p" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (size * 0.006 + 1.5).toFixed(1) + '"/>';
    }).join("");
    return '<svg class="pring" viewBox="0 0 ' + size + " " + size + '" aria-hidden="true">' +
      '<circle class="pring__track" cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke-width="' + sw + '"/>' + arcs + notch + tips + "</svg>";
  }
  function brokenRing(size, state) {
    const cx = size / 2, cy = size / 2, r = size * 0.34, sw = size * 0.022;
    return '<svg class="pring pring--bad" viewBox="0 0 ' + size + " " + size + '" aria-hidden="true">' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="currentColor" stroke-width="' + sw + '" stroke-dasharray="3 7"/>' +
      '<path d="M' + (cx - r * 0.55) + " " + (cy - r * 0.5) + " L" + (cx + r * 0.1) + " " + (cy + r * 0.05) + " L" + (cx - r * 0.15) + " " + (cy + r * 0.55) + '" fill="none" stroke="currentColor" stroke-width="' + sw + '"/>' +
      "</svg>";
  }

  function dossierDial(p, d) {
    const S = 400, cx = 200, cy = 200, r = 118, sw = 13, gap = 16;
    const n = d.segments.length || 1;
    const blockers = signState(p, d).blockers;
    const blockersFor = (id) => blockers.filter((b) => b.seg === id).length;
    const span = (360 - gap * n) / n - 6;
    const arcs = d.segments.map((sg, i) => {
      const a0 = -90 + i * (span + gap) + 8, a1 = a0 + span;
      const st = sg.status;
      const cls = st === "closed" ? "bone" : st === "queued" ? "queued" : st === "reviewing" ? "review" : "open";
      const extra = st === "reviewing" ? '<path class="dial__scan" d="' + arcD(cx, cy, r, a0 + 4, a0 + 18) + '" stroke-width="' + (sw + 6) + '"/>' : "";
      return '<g class="dial__g dial__g--' + st + '" data-seg="' + esc(sg.id) + '"><path class="dial__a dial__a--' + cls + '" d="' + arcD(cx, cy, r, a0, a1) + '" stroke-width="' + sw + '"/>' + extra + "</g>";
    }).join("");
    const midAngle = (i) => -90 + i * (span + gap) + 8 + span / 2;
    const labels = d.segments.map((sg, i) => {
      const m = midAngle(i);
      const x = 50 + 44 * Math.cos((m * Math.PI) / 180);
      const y = 50 + 44 * Math.sin((m * Math.PI) / 180);
      const c = counts(sg);
      const open = sg.status !== "closed";
      const bl = open ? (sg.gap || []).length : 0;
      return '<button type="button" class="dial__l" data-seg="' + esc(sg.id) + '" data-href="' + sUrl(p, d, sg) + '" style="left:' + x.toFixed(1) + "%;top:" + y.toFixed(1) + '%" aria-label="' + attr(sg.id + " " + ST[sg.status].l + (open ? "，" + bl + " 项缺口" : "")) + '">' +
        '<span class="mono dial__lid">' + esc(sg.id) + "</span>" + tag(sg.status) +
        '<span class="mono dial__lc">' + (open ? bl + " 项缺口" : "已关闭") + "</span></button>";
    }).join("");
    const notches = d.segments.map((sg, i) => {
      if (sg.status === "closed" || !blockersFor(sg.id)) return "";
      const m = midAngle(i);
      const [x, y] = polar(cx, cy, r + 7, m);
      return '<circle class="dial__n" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3"/>';
    }).join("");
    return '<div class="dial" data-dossier="' + esc(d.id) + '">' +
      '<svg class="dial__svg" viewBox="0 0 ' + S + " " + S + '" aria-hidden="true"><circle class="dial__track" cx="' + cx + '" cy="' + cy + '" r="' + r + '"/>' + arcs + notches + "</svg>" +
      labels +
      '<div class="dial__core"><span class="dial__st">' + esc(ST[d.state].l) + '</span><b class="dial__cnt mono">' + (d.state === "archived" ? "已签收" : blockers.length + " 项未完成") + '</b>' +
        '<span class="dial__hint" data-hintline>' + (d.state === "archived" ? esc(fmt(d.sign.at)) : d.next ? esc(d.next.short || d.next.text) : "") + "</span>" +
        '<a class="dial__cta" href="' + dUrl(p, d) + '/sign">' + (d.state === "archived" ? "看签收记录" : d.state === "pending" ? "可以签收 →" : "还不能签收 →") + "</a></div>" +
      "</div>";
  }

  /* ---------- 项目总览：项目是仪表，不是一行 ---------- */
  function viewHub(r) {
    const bays = D.projects.map((p) => {
      if (p.state === "missing" || p.state === "broken") {
        const bad = p.ledger && p.ledger.bad[0];
        return '<a class="bay bay--bad" href="' + pUrl(p) + '">' +
          '<div class="bay__hd"><span class="mono">' + esc(p.id) + '</span><h2>' + esc(p.name) + "</h2>" + tag(p.state === "missing" ? "missing" : "broken") + "</div>" +
          '<div class="bay__ring">' + brokenRing(240) + '<span class="bay__center mono">账本读不到</span></div>' +
          '<p class="bay__ask">' + (p.state === "missing" ? "目录不在：" + esc(p.root) : (bad ? "读不动：" + esc(bad.file + ":" + bad.n) : esc(p.stateNote))) + "</p>" +
          '<p class="bay__next">' + (p.state === "missing" ? "登记仍在 " + esc(p.missing ? p.missing.registry : "hub.json") + " · 两条修复路" : "事实停在最后一次能读通的位置") + "</p>" +
          '<div class="bay__ft"><span class="mono">' + (p.state === "missing" ? "看修复 →" : "看这一行 →") + "</span></div></a>";
      }
      const aw = awaiting(p);
      const act = p.dossiers.find((d) => d.state === "active");
      const phases = p.phases || [];
      return '<a class="bay' + (aw ? " bay--alert" : "") + '" href="' + pUrl(p) + '">' +
        '<div class="bay__hd"><span class="mono">' + esc(p.id) + '</span><h2>' + esc(p.name) + "</h2>" + tag(p.state) + "</div>" +
        '<div class="bay__ring">' + ringOfDossiers(p, 240) + '<span class="bay__center mono">' + p.dossiers.length + " 份档案</span></div>" +
        '<p class="bay__ds mono">' + p.dossiers.map((d) => d.id + " " + ST[d.state].l).join(" · ") + "</p>" +
        '<p class="bay__ask">' + (aw ? aw.id + " 待签收 · 需要你按下" : "没有需要你的动作") + "</p>" +
        '<p class="bay__next">' + (act ? act.id + " " + act.name + " 是当前档案" : "没有活跃档案") + (phases.length ? " · " + ((phases.find((x) => x.id === p.activePhase) || {}).id || "没有进行中的计划段") + " 进行中" : " · 这里没有它的整体计划") + "</p>" +
        '<div class="bay__ft"><span class="mono">' + p.dossiers.map((d) => d.id).join(" · ") + "</span><span class=\"mono\">进入项目 →</span></div></a>";
    }).join("");
    const empty = D.projects.length === 0;
    return '<section class="view" tabindex="-1">' +
      '<header class="vhead"><h1>项目</h1><p class="sub">' + D.projects.length + " 个项目 · " + D.projects.filter((p) => (p.dossiers || []).some((d) => d.state === "pending")).length + " 个待签收 · " + D.projects.filter((p) => p.state === "missing").length + " 个目录不存在</p></header>" +
      (empty ? '<section class="block"><h2 class="block__h">这个工作区还没有账本</h2><p class="quietline">没有 .deed 就没有状态可读：项目、档案、段、条目都不存在，也就没有下一步。这不是「没有事要做」，是还没有接上。</p><div class="cmd"><code>' + esc(D.detached.cmd || "deed init") + '</code><button type="button" data-copy="' + attr(D.detached.cmd || "deed init") + '">复制</button></div></section>' : '<div class="bays">' + bays + "</div>") +
      (D.detached && D.detached.path ? '<p class="footline">未接入 <code>' + esc(D.detached.path) + '</code> 没有 .deed。 <button type="button" class="copy-inline" data-copy="' + attr(D.detached.cmd) + '">复制 init 命令</button></p>' : '') +
      "</section>";
  }

  /* ---------- 项目：主体是档案，计划是可选的段条 ---------- */
  function viewProject(r) {
    const p = r.project;
    if (p.state === "missing") return viewMissing(p, r);
    if (p.state === "broken") return viewBroken(p, r);
    // 登记表里的别的项目：这一页没有它的账本，就不假装有。
    if (p.partial)
      return '<section class="view" tabindex="-1"><header class="phead"><span class="mono">' + esc(p.id) + '</span><h1>' + esc(p.name) + "</h1>" + tag(p.state) + '<span class="mono phead__path">' + esc(p.root) + "</span></header>" +
        '<p class="whyline">这个项目只在登记表里：完整事实在它自己的账本里（在那个根目录运行 <code>deed panel</code>）。这一页只给出登记与最近活动。</p>' +
        '<p class="kvline"><span class="mono">最近活动</span><span>' + esc(fmt(p.lastActivity)) + "</span></p></section>";
    const sel = r.q.get("phase");
    const phases = Array.isArray(p.phases) ? p.phases : [];
    const rows = sel ? p.dossiers.filter((d) => d.phase === sel) : p.dossiers;
    const head = '<header class="phead"><span class="mono">' + esc(p.id) + '</span><h1>' + esc(p.name) + "</h1>" + tag(p.state) + '<span class="mono phead__path">' + esc(p.root) + "</span></header>";
    // 不变的那几句在最上面：会随阶段改的东西不叫背景。项目「目标」是计划的一部分（roadmap.goal），
    // 不放在这里冒充项目身份——它会变，而这一栏要的是读一次就成立的上下文。
    const bg = p.declaration?.background ?? null;
    const identity = '<p class="pxline"><span class="mono">背景</span>' +
      (bg
        ? "<b>" + esc(bg) + "</b>"
        : '<span class="quietline">还没写：deed project --background &quot;是什么、为谁、不做什么&quot;——它不随阶段改，读它才拿得到这个项目的上下文</span>' +
          '<button type="button" class="copy-inline" data-copy="deed project --background &quot;是什么、为谁、不做什么&quot;">复制</button>') +
      "</p>";
    const declared = p.declaration;
    const layers = declared ? (declared.layers || []).map((l) => (typeof l === "string" ? l : l.name || l.dir)).filter(Boolean) : [];
    const shapeLine = declared && (declared.shape || layers.length)
      ? '<p class="pxline mono">' + esc([declared.shape, layers.join(" · ")].filter(Boolean).join("   ")) + "</p>"
      : "";
    // 段条是筛选，不是容器：档案在它外面，选一段只是把那一批期筛出来。
    const strip = phases.length
      ? '<nav class="planstrip" aria-label="计划段（筛选）">' +
        '<a class="pchip' + (sel ? "" : " on") + '" href="' + pUrl(p) + '"><span class="mono">全部</span><span class="mono">' + p.dossiers.length + "</span></a>" +
        phases.map((ph) => {
          const ds = p.dossiers.filter((d) => d.phase === ph.id);
          return '<a class="pchip pchip--' + ph.state + (sel === ph.id ? " on" : "") + '" href="' + pUrl(p) + "?phase=" + ph.id + '" title="' + attr(ph.note || "") + '">' +
            '<span class="mono">' + esc(ph.id) + "</span>" + esc(ph.title) + '<span class="mono">' + ds.length + "</span></a>";
        }).join("") + "</nav>"
      : '<p class="planabsent"><span class="mono">计划</span><span class="quietline">这个项目没有整体计划（可选）：期之间怎么排还没定，档案不依赖它。</span>' +
        '<button type="button" class="copy-inline" data-copy="deed roadmap --goal &quot;这个项目要变成什么&quot;">复制写计划的命令</button></p>';
    const cur = phases.find((x) => x.id === sel) || null;
    const cards = rows.map((d) => {
      const open = d.segments.reduce((n, s) => n + (s.tasks || []).filter((t) => t.status === "todo" || t.status === "claimed").length, 0);
      return '<a class="drow drow--' + d.state + '" href="' + dUrl(p, d) + '">' +
        '<span class="mono drow__id">' + esc(d.id) + "</span>" +
        '<b class="drow__name">' + esc(d.name) + "</b>" + tag(d.state) +
        '<span class="drow__goal">' + esc(shorten(d.goal || "（没有目标句）", 90)) + "</span>" +
        '<span class="mono drow__meta">' + d.segments.length + " 段 · " + open + " 条未做 · 讨论 " + d.talk.length + " 轮 · " + esc(fmt(d.lastActivity || d.openedAt)) + "</span>" +
        (d.next ? '<span class="mono drow__next">下一步 · ' + esc(shorten(d.next.text, 70)) + "</span>" : "") +
        "</a>";
    }).join("");
    return '<section class="view" tabindex="-1">' + head + identity + shapeLine + strip +
      (cur ? '<p class="planread__now">筛的是 ' + esc(cur.id + " " + cur.title) + " · " + esc(openText(p, cur)) + (cur.note ? " · " + esc(cur.note) : "") + "</p>" : "") +
      (rows.length ? '<div class="drowlist">' + cards + "</div>" : '<p class="empty">这个项目还没有开过档案：deed open --goal &quot;这一期要做成什么&quot;。</p>') +
      bulkSign(p, rows) +
      '<div class="dfoot"><a class="dchip dchip--all" href="' + pUrl(p) + '/dossiers">全部档案 · 按状态看 →</a></div>' +
      "</section>";
  }
  function openText(p, ph) {
    const ds = p.dossiers.filter((d) => d.phase === ph.id);
    const open = ds.reduce((n, d) => n + signState(p, d).blockers.length, 0);
    return ds.length + " 份档案" + (open ? " · " + open + " 项未完成" : "");
  }

  function viewBroken(p, r) {
    const bad = p.ledger && p.ledger.bad[0];
    return '<section class="view" tabindex="-1">' +
      '<header class="phead"><span class="mono">' + esc(p.id) + '</span><h1>' + esc(p.name) + "</h1>" + tag("broken") + '<span class="mono phead__path">' + esc(p.root) + "</span></header>" +
      '<div class="missface">' + brokenRing(260) + '<div class="missface__core"><b>读不动</b><span class="mono">' + esc(bad ? bad.file + ":" + bad.n : p.stateNote) + '</span><span class="mono">事实停在最后一次能读通的位置</span></div></div>' +
      (bad ? '<section class="block"><h2 class="block__h">这一行读不动 · 只挪，不删</h2><code>' + esc(bad.excerpt) + '</code><p class="quietline">' + esc(bad.error) + '</p><div class="cmd"><code>' + esc(bad.fix) + '</code><button type="button" data-copy="' + attr(bad.fix) + '">复制</button></div></section>' : '') +
      '</section>';
  }

  function viewMissing(p, r) {
    return '<section class="view" tabindex="-1">' +
      '<header class="phead"><span class="mono">' + esc(p.id) + '</span><h1>' + esc(p.name) + "</h1>" + tag("missing") + '<span class="mono phead__path">' + esc(p.root) + "</span></header>" +
      '<div class="missface">' + brokenRing(260) + '<div class="missface__core"><b>读不到</b><span class="mono">' + esc(p.missing.error) + '</span><span class="mono">登记仍在 ' + esc(p.missing.registry) + "</span></div></div>" +
      '<section class="block"><h2 class="block__h">两条修复路 · 只做一条</h2>' +
        p.missing.fixes.map((fx) => '<div class="fixrow"><p>' + esc(fx.text) + '</p><div class="cmd"><code>' + esc(fx.cmd) + '</code><button type="button" data-copy="' + attr(fx.cmd) + '">复制</button></div></div>').join("") +
        '<p class="src">移除登记不删盘上的东西；恢复目录不需要重新登记。</p></section>' +
      "</section>";
  }

  /* ---------- 全部档案 ---------- */
  function viewShelf(r) {
    const p = r.project;
    const cols = [["active", "活跃"], ["pending", "待签收"], ["archived", "已归档"]];
    return '<section class="view" tabindex="-1">' +
      '<header class="vhead"><h1>全部档案</h1><p class="sub">' + p.dossiers.length + " 份 · 归档仍可打开与重新聚焦</p></header>" +
      bulkSign(p) +
      '<div class="shelfcols">' + cols.map(([k, label]) => {
        const rows = p.dossiers.filter((d) => d.state === k);
        return '<section class="scol"><header>' + label + ' <span class="mono">' + rows.length + '</span></header><div class="scol__bd">' +
          (rows.length ? rows.map((d) => '<a class="srow" href="' + dUrl(p, d) + '"><span class="mono">' + esc(d.id) + "</span><b>" + esc(d.name) + "</b>" + tag(d.state) +
            '<span class="srow__goal">' + esc(shorten(d.goal || "（没有目标句）", 60)) + "</span>" +
            '<em class="mono">' + esc(d.phase) + " · " + d.segments.length + " 段 · " + esc(fmt(d.openedAt)) + "</em></a>").join("") : '<p class="empty">这一组是空的。</p>') +
          "</div></section>";
      }).join("") + "</div></section>";
  }

  // 一堆期等着签、一个个点不现实：这里一次收完。每一次仍然各自过一次闸，
  // 签不成的那些把话交回来（整批不写，账本要么全落要么一字不落）。
  function bulkSign(p, only) {
    const pending = (only ?? p.dossiers ?? []).filter((d) => d.state === "pending");
    if (pending.length === 0) return "";
    // 待签只有一期时也从展开态开始：折叠起来等于把唯一的签收按钮藏在标题后面，
    // 人看到的是「待签收 1 份」这一行字，找不到能按的东西。
    return '<details class="bulksign" open>' +
      '<summary>待签收 ' + pending.length + ' 份' + (pending.length > 1 ? ' · 可以一次收完' : '') + '</summary>' +
      '<ul>' + pending.map((d) => '<li><label><input type="checkbox" class="bulkpick" value="' + esc(d.id) + '" checked>' +
        '<span class="mono">' + esc(d.id) + '</span><b>' + esc(d.name) + '</b>' +
        '<em class="quietline">' + esc(d.goal || "（没有目标句）") + '</em></label></li>').join("") + '</ul>' +
      '<label class="lbl" for="bulkwords">签收原话（可空，一次只写一句）</label>' +
      '<textarea id="bulkwords" class="wordsin" rows="2" placeholder="例：这一批我都认了。"></textarea>' +
      '<div class="cmd"><button type="button" class="press" data-bulk>' + (pending.length > 1 ? '全部签收' : '签收') + '</button></div>' +
      '<p class="quietline">按下去走 POST /gate，一次写 ' + pending.length + ' 条 sign（勾掉的除外）。</p>' +
      '</details>';
  }

  /* ---------- 档案：诊断环 ---------- */
  function viewDossier(r) {
    const p = r.project, d = r.dossier, sec = r.q.get("sec");
    const gaps = gapsOf(p, d);
    const gate = signState(p, d);
    const reasons = gaps.slice(0, 3).map((g) => {
      const m = /(S\d\d\.\d+)/.exec(g.text);
      return '<li class="reason" data-seg="' + esc(m ? m[1] : "") + '"><a href="' + g.route + '"><span>' + esc(g.text) + '</span><span class="mono">' + esc(g.sub) + "</span></a></li>";
    }).join("");
    const side =
      '<aside class="diag__side">' +
      '<h2 class="side__h">' + (d.state === "archived" ? "签收记录" : gate.blockers.length ? gate.blockers.length + " 项未完成" : "没有阻塞") + "</h2>" +
      (d.state === "archived"
        ? (d.sign.words ? '<blockquote class="quote">' + esc(d.sign.words) + '</blockquote>' : '<p class="quietline">签收时没有写原话。</p>') + '<p class="mono src">' + esc(d.sign.by) + " · " + esc(fmtFull(d.sign.at)) + " · " + (d.sign.forced ? "强制（例外）" : "常规") + "</p>"
        : gate.blockers.length
          ? '<ol class="reasons">' + reasons + "</ol>" + (gate.blockers.length > 3 ? '<a class="more" href="' + dUrl(p, d) + '/sign">还有 ' + (gate.blockers.length - 3) + " 项，在签收页 →</a>" : "")
          : '<p class="quietline">所有段已关闭，没有未结条目；延后/放弃已记原因。</p><p class="quietline">签收写下你的原话即可。</p>') +
      '<p class="gatestate mono">签收：' + (d.sign ? "已签收 " + esc(fmt(d.sign.at)) : gate.open ? "可行" : "暂不能 · " + gate.blockers.length + " 项未完成") + "</p>" +
      '<a class="side__act" href="' + dUrl(p, d) + '/sign">' + (d.sign ? "看签收记录 →" : "打开签收 →") + "</a>" +
      "</aside>";
    return '<section class="view" tabindex="-1">' +
      '<header class="dhead"><span class="mono dhead__id">' + esc(d.id) + '</span><h1>' + esc(d.name) + "</h1>" + tag(d.state) + (d.focus ? '<span class="tag">当前</span>' : "") + '<span class="mono dhead__ph">' + esc(d.phase || "—") + " · " + esc(d.owner || "—") + "</span></header>" +
      // 目标句与讨论是这一期自己的东西：放在最上面一行，别塞进脚注。
      '<p class="goalbar"><span class="mono">目标</span><b>' + esc(d.goal || "（还没有目标句：deed goal \"这一期要做成什么\"）") + "</b></p>" +
      '<p class="talkbar"><span class="mono">讨论</span><span>' +
        (d.talk.length
          ? d.talk.length + " 轮 · 最近 " + esc(fmt(d.talk[d.talk.length - 1].at)) + " · " + esc(shorten(d.talk[d.talk.length - 1].text || "（原文未进账本）", 64))
          : "账本里还没有对话：有钩子时原文自己进账本，deed 不替人补记") +
        '</span><a href="' + dUrl(p, d) + '?sec=talk">看讨论 →</a></p>' +
      '<div class="diag">' + dossierDial(p, d) + side + "</div>" +
      // 讨论、验收、账本都是这一期自己的面：在页内展开，不进右栏。
      // 右栏只留「从列表点开的一条详情」——否则档案的一半内容要靠点开一个浮层才看得见。
      (sec === "accept" || sec === "talk" || sec === "ledger"
        ? '<section class="secface">' + (sec === "accept" ? secAccept(p, d) : sec === "talk" ? secTalk(p, d) : secLedger(p, d)) + "</section>"
        : "") +
      '<nav class="alters" aria-label="档案的其他面"><a' + (sec === "accept" ? ' class="on"' : "") + ' href="' + dUrl(p, d) + '?sec=accept">验收与审查</a><a' + (sec === "talk" ? ' class="on"' : "") + ' href="' + dUrl(p, d) + '?sec=talk">讨论</a><a' + (sec === "ledger" ? ' class="on"' : "") + ' href="' + dUrl(p, d) + '?sec=ledger">账本</a></nav>' +
      "</section>";
  }

  function secAccept(p, d) {
    const rows = d.segments.map((s) => {
      const rv = s.review ? rev(d, s.review) : null;
      return '<li class="arow"><a href="' + (rv ? rUrl(p, d, rv) : sUrl(p, d, s)) + '">' +
        '<span class="mono arow__id">' + esc(s.id) + "</span>" +
        '<span class="arow__n">' + (rv ? esc(rv.id + " · " + rv.by + " · " + fmt(rv.at)) : "没有审查") + "</span>" +
        (rv ? tag(rv.voided ? "voided" : rv.stale ? "stale" : rv.state) : tag(s.status === "closed" ? "skip" : "none")) + "</a></li>";
    }).join("");
    return '<h2 class="side__h">验收 · 每段的审查</h2><ul class="arows">' + rows + "</ul>";
  }
  function secTalk(p, d) {
    return '<h2 class="side__h">讨论 · 原文与机器记录</h2><ol class="talk">' + d.talk.map((t) => '<li class="talk__i"><header><span class="mono">第 ' + t.round + ' 轮 · ' + esc(t.by === "user" ? "人" : "agent") + '</span><span class="mono">' + esc(fmtFull(t.at)) + "</span></header>" +
      (t.text ? "<p>" + esc(t.text) + "</p>" : '<p class="miss">原文未进账本（宿主钩子未接）· 只留 <code>' + esc(t.hash || "") + "</code></p>") + "</li>").join("") + "</ol>";
  }
  function secLedger(p, d) {
    const list = eventsFor(p, dUrl(p, d)).slice().reverse();
    return '<h2 class="side__h">账本 · 这份档案的事件</h2><ul class="elist">' + list.map((e) => '<li><a href="' + e.route + '"><span class="mono">#' + e.n + " " + esc(fmt(e.at)) + '</span><span class="mono k">' + esc(e.k) + "</span><span>" + esc(e.act) + "</span></a></li>").join("") + '</ul><a class="more" href="' + pUrl(p) + '/ledger">整个项目的账本 →</a>';
  }
  /* ---------- 段：任务场 ---------- */
  const LANES = [["todo", "未做"], ["claimed", "已领取"], ["delivered", "已交付"], ["accepted", "已判"], ["deferred", "延后"], ["dropped", "放弃"]];
  function viewSegment(r) {
    const p = r.project, d = r.dossier, s = r.segment;
    const c = counts(s);
    const lanes = LANES.map(([k, label]) => {
      const list = s.tasks.filter((t) => t.status === k);
      return '<section class="lane lane--' + k + (list.length ? '' : ' lane--empty') + '" data-lane="' + k + '"><header tabindex="0" role="button" aria-pressed="false"><span>' + label + '</span><span class="mono">' + list.length + '</span></header><div class="lane__nodes">' +
        list.map((t) => {
          const last = t.deliveries && t.deliveries.length ? t.deliveries[t.deliveries.length - 1] : null;
          const read = t.claim ? t.claim.worker + " · 已领取 " + since(t.claim.at) + " · " + t.claim.paths.join(" ")
            : last ? last.by + " 交付于 " + fmt(last.at) + " · " + last.changed.length + " 个路径 · 检查点 " + last.checkpoint
            : "没有领取";
          const gapHit = (s.gap || []).find((g) => g.indexOf(t.id) >= 0);
          const meta = t.claim ? t.claim.worker + " · " + since(t.claim.at) : last ? last.by + " · " + fmt(last.at) : "未领取";
          return '<button type="button" class="node node--' + k + (gapHit ? " node--blocked" : "") + '" data-task="' + esc(t.id) + '" data-href="' + tUrl(p, d, s, t) + '" data-read="' + attr(read + (gapHit ? " · 阻塞：" + gapHit : "")) + '" aria-label="' + attr(t.id + " " + t.title + " · " + ST[k].l + (gapHit ? " · 阻塞：" + gapHit : "")) + '">' +
            '<span class="node__mk">' + mk(ST[k].m) + '</span><span class="mono node__id">' + esc(t.id) + '</span><span class="node__t">' + esc(t.title) + '</span><span class="mono node__meta">' + esc(meta) + "</span></button>";
        }).join("") +
        (list.length ? "" : '<span class="lane__none mono">—</span>') + "</div></section>";
    }).join("");
    const rv = s.review ? rev(d, s.review) : null;
    return '<section class="view" tabindex="-1">' +
      '<header class="shead"><span class="mono shead__id">' + esc(s.id) + '</span><h1>' + esc(s.title || ST[s.status].l) + "</h1>" + (s.title ? tag(s.status) : "") +
        '<span class="mono shead__c">' + s.tasks.length + " 个条目 · " + esc(countText(s)) + "</span></header>" +
      '<p class="whyline">' + (s.status === "closed" ? "已关闭：" + esc(s.closedWhy || "") : '<b>' + (s.gap || []).length + " 项还不能关闭</b><button type=\"button\" class=\"why-btn\" data-act=\"reasons\">查看原因</button><span class=\"mono\">关闭条件：每项都有交付与结论；审查可选</span>") + '<span class="mono why-next">下一步：' + (s.status === "closed" ? "无" : s.reviewPending ? "等 " + esc(s.review) + " 结论" : "发清单或催领取") + "</span></p>" +
      '<div class="field" data-seg="' + esc(s.id) + '">' + lanes + "</div>" +
      '<div class="fieldread" data-fieldread><span class="mono">' + (s.status === "closed" ? "关闭于 " + esc(fmt(s.closedAt)) : "悬停条目看领取与交付；点开看详情") + "</span>" +
        '<span class="mono rvmin">审查 ' + (rv ? '<a href="' + rUrl(p, d, rv) + '">' + esc(rv.id) + " · " + esc(ST[rv.state].l) + "</a>" : "没有审查 · " + '<button type="button" class="copy-inline" data-copy="' + attr("deed review " + s.id + " --brief") + '">复制发清单命令</button>') + "</span></div>" +
      "</section>";
  }

  /* ---------- 条目抽屉 ---------- */
  function dockTask(r) {
    const p = r.project, d = r.dossier, s = r.segment, t = r.task;
    const rv = t.verdict ? rev(d, t.verdict.review) : null;
    const claim = t.claim
      ? '<div class="who"><svg class="tieline" viewBox="0 0 200 30" aria-hidden="true"><path d="M4 15 H70" /><circle cx="4" cy="15" r="2.5"/><path d="M70 15 H196" stroke-dasharray="2 3"/><circle cx="196" cy="15" r="2.5"/></svg>' +
        '<span class="mono who__k">worker</span><b class="mono">' + esc(t.claim.worker) + '</b><span class="mono">已领取 ' + esc(since(t.claim.at)) + '</span><code class="who__p">' + esc(t.claim.paths.join(" ")) + "</code></div>"
      : '<p class="quietline">没有领取。下一条命令交给任一 worker。</p>';
    const dels = t.deliveries && t.deliveries.length ? t.deliveries.map((x, i) => '<div class="deliv' + (x.rejected ? " deliv--bad" : "") + '">' +
      '<header><span class="mono">#' + (i + 1) + " · " + esc(fmt(x.at)) + '</span><b class="mono">' + esc(x.by) + "</b>" + (x.rejected ? '<span class="tag tag--bad">被拒</span>' : "") + "</header>" +
      '<p class="deliv__w">' + esc(x.words) + "</p>" +
      '<ul class="paths">' + x.changed.map((cc) => '<li><span class="paths__n" aria-hidden="true"></span><code>' + esc(cc) + "</code></li>").join("") + "</ul>" +
      '<p class="mono deliv__r">' + (x.ran ? esc(x.ran.cmd) + " · 退出 " + x.ran.exit + " · " + esc(x.ran.tests) : "这一条没有当场跑命令") + " · 检查点 " + esc(x.checkpoint) + "</p>" +
      (x.rejected ? '<p class="deliv__no">' + mk("crack") + esc(x.rejectWhy) + "</p>" : "") + "</div>").join("") : '<p class="quietline">还没有交付记录。</p>';
    return '<header class="dock__hd"><div><span class="mono dock__id">' + esc(t.id) + '</span><h2>' + esc(t.title) + "</h2></div>" + tag(t.status) +
      '<a class="dock__x" href="' + sUrl(p, d, s) + '" aria-label="收起">×</a></header>' +
      '<div class="dock__bd">' +
      '<p class="mono dock__next">下一步 · ' + esc(t.next ? t.next.text : "—") + "</p>" +
      '<section class="dsec"><h3>谁在做</h3>' + claim +
        (t.next && t.next.cmd ? '<div class="cmd"><code>' + esc(t.next.cmd) + '</code><button type="button" data-copy="' + attr(t.next.cmd) + '">复制</button></div>' : "") + "</section>" +
      '<section class="dsec"><h3>交了什么</h3>' + dels + "</section>" +
      (t.verdict ? '<section class="dsec"><h3>审查判定</h3><p>' + tag(t.verdict.kind) + '</p><p class="quietline">' + esc(t.verdict.note) + '</p><p class="mono src">' + esc(fmt(t.verdict.at)) + (rv && rv.stale ? " · 随 " + rv.id + " 过期" : "") + "</p></section>" : "") +
      (t.defer ? '<section class="dsec"><h3>延后</h3><p class="quietline">' + esc(t.defer.why) + '</p><p class="mono src">重开条件：' + esc(t.defer.reopen) + " · " + esc(fmt(t.defer.at)) + "</p></section>" : "") +
      (t.drop ? '<section class="dsec"><h3>放弃</h3><p class="quietline">' + esc(t.drop.why) + '</p><p class="mono src">由 ' + esc(t.drop.by) + " · " + esc(fmt(t.drop.at)) + "</p></section>" : "") +
      '<details class="quiet"><summary>标准、来源、背景</summary><p><b>标准</b> ' + esc(t.criteria) + '</p><p class="quietline"><b>来源</b> ' + esc(t.source) + '</p><p class="quietline"><b>背景</b> ' + esc(t.background) + "</p></details>" +
      '<details class="quiet"><summary>来源事件</summary>' + eventsFor(p, sUrl(p, d, s) + "/t/" + t.id).reverse().map((e) => '<p class="mono src">#' + e.n + " · " + esc(fmt(e.at)) + " · " + esc(e.k) + " · " + esc(e.act) + "</p>").join("") + "</details>" +
      "</div>";
  }

  /* ---------- 覆盖层外壳 ---------- */
  function underSegment(r) {
    const p = r.project, d = r.dossier, s = r.segment;
    const nodes = s.tasks.map((t) => '<span class="node node--' + t.status + '"><span class="mono node__id">' + esc(t.id) + "</span></span>").join("");
    return '<section class="view view--under" aria-hidden="true"><header class="shead"><span class="mono shead__id">' + esc(s.id) + "</span><h1>" + esc(ST[s.status].l) + "</h1>" + tag(s.status) + "</header>" +
      '<div class="field field--ghost">' + nodes + "</div></section>";
  }
  function underDossierDim(r) {
    const d = r.dossier;
    return '<section class="view view--under" aria-hidden="true"><header class="dhead"><span class="mono">' + esc(d.id) + "</span><h1>" + esc(d.name) + "</h1>" + tag(d.state) + "</header></section>";
  }

  function dockReasons(r) {
    const p = r.project, d = r.dossier, s = r.segment;
    const rows = (s.gap || []).map((g) => {
      const m = /(S\d\d\.\d+\.t\d+|t\d+)/.exec(g);
      const t = m ? s.tasks.find((x) => x.id === m[1].split(".").pop()) : null;
      return '<li><a href="' + (t ? tUrl(p, d, s, t) : r.segment.review ? rUrl(p, d, rev(d, s.review)) : sUrl(p, d, s)) + '"><span class="mono">' + esc(m ? m[1] : s.id) + "</span><span>" + esc(g) + "</span></a></li>";
    });
    const extra = s.tasks.filter((t) => ["todo", "claimed", "delivered"].indexOf(t.status) >= 0 && !(s.gap || []).some((g) => g.indexOf(t.id) >= 0)).map((t) =>
      '<li><a href="' + tUrl(p, d, s, t) + '"><span class="mono">' + esc(t.id) + '</span><span>' + esc(t.title + " · " + ST[t.status].l) + "</span></a></li>");
    const all = rows.concat(extra);
    return '<header class="dock__hd"><div><span class="mono dock__id">' + esc(s.id) + '</span><h2>为什么还不能关闭</h2></div><a class="dock__x" href="' + sUrl(p, d, s) + '" aria-label="收起">×</a></header>' +
      '<div class="dock__bd"><p class="src">共 ' + all.length + ' 条</p><ul class="dl">' + all.join("") + '</ul><p class="src">关闭条件：每项都有交付与结论（交付、接收、延后、放弃都算），审查可选。</p>' +
      (s.review ? '<a class="more" href="' + rUrl(p, d, rev(d, s.review)) + '">打开审查 ' + esc(s.review) + " →</a>" : "") + "</div>";
  }

  /* 悬停：带亮相关对象，换读数 */
  function wireHovers() {
    const hint = document.querySelector("[data-hintline]");
    if (hint) {
      const initial = hint.textContent;
      const labels = document.querySelectorAll(".dial__l");
      labels.forEach((lab) => {
        const segId = lab.getAttribute("data-seg");
        const group = document.querySelector('.dial__g[data-seg="' + segId + '"]');
        const enter = () => {
          if (group) group.classList.add("on");
          const st = lab.querySelector(".st__l");
          const cnt = lab.querySelector(".dial__lc");
          hint.textContent = segId + " · " + (st ? st.textContent : "") + (cnt ? " · " + cnt.textContent : "");
        };
        const leave = () => { if (group) group.classList.remove("on"); hint.textContent = initial; };
        lab.addEventListener("mouseenter", enter); lab.addEventListener("focus", enter);
        lab.addEventListener("mouseleave", leave); lab.addEventListener("blur", leave);
        lab.addEventListener("click", () => { const href = lab.getAttribute("data-href"); if (href) location.hash = href; });
      });
      document.querySelectorAll(".reason").forEach((li) => {
        const segId = li.getAttribute("data-seg");
        const group = segId ? document.querySelector('.dial__g[data-seg="' + segId + '"]') : null;
        li.addEventListener("mouseenter", () => { if (group) group.classList.add("on"); });
        li.addEventListener("mouseleave", () => { if (group) group.classList.remove("on"); });
      });
    }
    const read = document.querySelector("[data-fieldread]");
    if (read) {
      const first = read.innerHTML;
      document.querySelectorAll(".node[data-task]").forEach((node) => {
        const enter = () => {
          read.innerHTML = '<span class="mono">' + node.getAttribute("data-task") + "</span><span>" + (node.getAttribute("data-read") || "") + "</span>" +
            '<a class="act" href="' + node.getAttribute("data-href") + '">打开条目 →</a>';
        };
        const leave = () => { read.innerHTML = first; };
        node.addEventListener("mouseenter", enter); node.addEventListener("focus", enter);
        node.addEventListener("mouseleave", leave); node.addEventListener("blur", leave);
        node.addEventListener("click", () => { const href = node.getAttribute("data-href"); if (href) location.hash = href; });
      });
    }
    document.querySelectorAll(".lane header").forEach((h) => {
      const toggle = () => {
        const lane = h.parentElement;
        const field = lane.parentElement;
        const key = lane.getAttribute("data-lane");
        const on = field.getAttribute("data-filter") !== key;
        if (on) field.setAttribute("data-filter", key);
        else field.removeAttribute("data-filter");
        document.querySelectorAll(".lane header").forEach((x) => x.setAttribute("aria-pressed", String(on && x.parentElement.getAttribute("data-lane") === key)));
        field.classList.remove("filtering");
        void field.offsetWidth;
        field.classList.add("filtering");
      };
      h.addEventListener("click", toggle);
      h.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
    });
    document.querySelectorAll(".pnode").forEach((li) => {
      const id = (li.querySelector(".mono") || {}).textContent;
      li.addEventListener("mouseenter", () => {
        document.querySelectorAll(".dchip").forEach((chip) => {
          chip.classList.toggle("lit", chip.getAttribute("data-ph") === id);
        });
      });
      li.addEventListener("mouseleave", () => {
        document.querySelectorAll(".dchip").forEach((chip) => chip.classList.remove("lit"));
      });
    });
  }

  /* ---------- 路由 ---------- */
  function parse(hash) {
    const raw = (hash == null ? location.hash || "" : String(hash)).replace(/^#/, "");
    const [path, qs] = raw.split("?");
    const q = new URLSearchParams(qs || "");
    const a = path.split("/").filter(Boolean);
    const r = { name: "hub", path: path || "/", q };
    if (a[0] === "search") { r.name = "search"; return r; }
    if (a[0] && a[0] !== "p") { r.name = "missingRoute"; return r; }
    if (a[0] === "p" && a[1]) {
      // 项目编号是 hub 发下来的那一串（可能带小写与连字符），原样比，不改写它。
      r.projectId = a[1];
      r.project = proj(r.projectId);
      if (!r.project) { r.name = "missingProject"; return r; }
      if (a[2] === "dossiers") r.name = "shelf";
      else if (a[2] === "ledger") r.name = "ledger";
      else if (a[2] === "claims") r.name = "claims";
      else if (a[2] === "s" && a[3]) {
        r.dossierId = a[3].toUpperCase();
        r.dossier = dos(r.project, r.dossierId);
        if (!r.dossier) { r.name = "missingDossier"; return r; }
        if (a[4] === "seg" && a[5]) {
          r.segmentId = a[5];
          r.segment = seg(r.dossier, r.segmentId);
          if (!r.segment) { r.name = "missingSegment"; return r; }
          r.name = "segment";
          if (a[6] === "t" && a[7]) {
            r.taskId = a[7];
            r.task = tsk(r.segment, r.taskId);
            r.name = r.task ? "task" : "missingTask";
          }
        } else if (a[4] === "review" && a[5]) {
          r.reviewId = a[5];
          r.review = rev(r.dossier, r.reviewId);
          if (!r.review) { r.name = "missingReview"; return r; }
          r.segment = seg(r.dossier, r.review.seg);
          r.name = "review";
        } else if (a[4] === "sign") r.name = "sign";
        else r.name = "dossier";
      } else r.name = "project";
    }
    return r;
  }

  function up(r) {
    if (r.name === "task") return sUrl(r.project, r.dossier, r.segment);
    if (r.name === "review") return r.segment ? sUrl(r.project, r.dossier, r.segment) : dUrl(r.project, r.dossier);
    if (r.name === "sign") return dUrl(r.project, r.dossier);
    if (r.name === "segment") return dUrl(r.project, r.dossier);
    if (r.name === "dossier") return pUrl(r.project);
    if (r.name === "shelf" || r.name === "ledger" || r.name === "claims") return pUrl(r.project);
    if (r.name === "search") return r.q.get("from") || "#/";
    if (r.name === "hub") return null;
    return "#/";
  }

  /* ---------- 审查 ---------- */
  function viewReview(r) {
    const p = r.project, d = r.dossier, s = r.segment, rv = r.review;
    const st = rv.voided ? "voided" : rv.stale ? "stale" : rv.state;
    const judged = !!(rv.results && rv.results.length);
    const files = [[rv.checklist, "清单"], [rv.rolepack, "角色包"], [rv.verdictFile, "结论"]].filter((x) => x[0]);
    return underSegment(r) + '<div class="overlay"><section class="panel" role="dialog" aria-modal="true" aria-labelledby="rvt">' +
      '<header class="panel__hd"><div><span class="mono">' + esc(rv.id) + " · " + esc(rv.seg) + '</span><h2 id="rvt">' + (rv.verdict ? "审查" + esc(ST[rv.verdict].l) + (rv.stale ? " · 结论过期" : "") : judged ? "判定已出，结论文件缺失" : "已送审，尚无结论") + "</h2></div>" + tag(st) + '<a class="panel__x" href="' + up(r) + '" aria-label="收起">×</a></header><div class="scanface" aria-hidden="true"></div>' +
      '<div class="panel__bd">' +
      '<p class="rvmeta mono">' + esc(rv.by) + " · " + esc(fmtFull(rv.at)) + " · " + (rv.verdict ? "结论 " + ST[rv.verdict].l : judged ? "逐条判定已出，结论文件未落" : "结论未落地") + "</p>" +
      (rv.stale ? '<p class="note note--bad">' + mk("stale") + "<span><b>结论过期。</b>" + esc(rv.stale.reason) + "</span></p>" : "") +
      (rv.voided ? '<p class="note note--bad">' + mk("void") + "<span><b>已作废。</b>" + esc(rv.voided.why) + " · " + esc(fmt(rv.voided.at)) + "</span></p>" : "") +
      (rv.skipWhy ? '<p class="note">' + mk("skip") + "<span><b>跳过审查。</b>" + esc(rv.skipWhy) + "</span></p>" : "") +
      (rv.sheet && rv.sheet.length ? '<h3 class="panel__h">清单</h3><ol class="sheet">' + rv.sheet.map((x, i) => '<li><span class="mono">' + String(i + 1).padStart(2, "0") + "</span><span>" + esc(x) + "</span></li>").join("") + "</ol>" : "") +
      '<h3 class="panel__h">逐条判定</h3>' +
      (rv.results.length ? '<ul class="vds">' + rv.results.map((x) => {
        const t = s ? s.tasks.find((y) => y.id === x.task) : null;
        return '<li class="vd vd--' + x.kind + '">' + mk(ST[x.kind].m) + '<a class="mono" href="' + tUrl(p, d, s, { id: x.task }) + '">' + esc(x.task) + "</a><span>" + esc(t ? t.title : "") + "</span>" + tag(x.kind) + '<em>' + esc(x.note) + "</em></li>";
      }).join("") + "</ul>" : '<p class="empty">' + (rv.state === "brief" ? "清单已发出，审查者还在读。" : "这次审查没有逐条判定。") + "</p>") +
      (rv.returned && rv.returned.length ? '<p class="returned mono">退回 ' + rv.returned.join(" · ") + "</p>" : "") +
      '<h3 class="panel__h">补充发现</h3>' + (rv.findings.length ? '<ul class="finds">' + rv.findings.map((f) => '<li><span class="mono">' + esc(f.id) + "</span><span>" + esc(f.text) + "</span></li>").join("") + "</ul>" : '<p class="empty">没有。</p>') +
      '<div class="files">' + files.map(([f, k]) => '<span><i class="mono">' + k + "</i><code>" + esc(f) + "</code></span>").join("") + "</div>" +
      (rv.state === "brief" && !judged ? '<div class="cmd"><code>' + esc('deed review ' + rv.seg + ' --log "pass|fail|skip"') + '</code><button type="button" data-copy="' + attr('deed review ' + rv.seg + ' --log "pass|fail|skip"') + '">复制</button></div>' : judged && !rv.verdict ? '<div class="cmd"><code>' + esc('deed review ' + rv.seg + ' --write-verdict') + '</code><button type="button" data-copy="' + attr('deed review ' + rv.seg + ' --write-verdict') + '">复制</button></div>' : "") +
      "</div></section></div>";
  }


  // 签收前该看什么：目标句是尺子，每条的标题/标准/最后一次交付是尺子上的刻度。
  // 从前这一屏只有「可以签收 / 不能签收」和一个按钮——按的人手里没有任何可验的东西。
  function acceptance(p, d) {
    const rows = (d.segments || []).flatMap((s) => (s.tasks || []).map((t) => ({ s, t })));
    if (!rows.length) return '';
    return '<details class="acceptance" open><summary>要验的点 · 目标句与每条标准</summary>' +
      (d.goal ? '<blockquote class="quote">' + esc(d.goal) + '</blockquote>' : '<p class="quietline">这一期没有目标句：签收没有尺子可对。</p>') +
      '<ul>' + rows.map(({ s, t }) => {
        const last = (t.deliveries || [])[t.deliveries.length - 1];
        return '<li><a class="mono" href="' + tUrl(p, d, s, { id: t.id }) + '">' + esc(t.id) + '</a>' +
          '<span>' + esc(t.title) + '</span>' +
          '<span class="mono quietline">标准 ' + esc(t.criteria || '（没有）') + '</span>' +
          (last ? '<em class="quietline">交付 ' + esc(last.words || '') + '</em>' : '<em class="quietline">没有交付记录</em>') +
          '</li>';
      }).join('') + '</ul></details>';
  }

  /* ---------- 签收 ---------- */
  function viewSign(r) {
    const p = r.project, d = r.dossier, gate = signState(p, d), sg = d.sign;
    const head = '<header class="panel__hd"><div><span class="mono">签收 · 人的动作</span><h2 id="sgt">' + esc(d.id + " " + d.name) + "</h2></div>" + tag(d.state) + '<a class="panel__x" href="' + up(r) + '" aria-label="收起">×</a></header>';
    if (sg) {
      return '<section class="view view--under" aria-hidden="true"><header class="dhead"><span class="mono">' + esc(d.id) + "</span><h1>" + esc(d.name) + "</h1></header></section>" +
        '<div class="overlay"><section class="panel panel--sign" role="dialog" aria-modal="true" aria-labelledby="sgt">' + head +
        '<div class="panel__bd"><div class="sealed"><span class="sealmark" aria-hidden="true">' + mk("seal") + '</span><span class="mono">已签收</span><span class="mono">' + esc(fmtFull(sg.at)) + "</span></div>" +
        '<blockquote class="quote">' + esc(sg.words) + '</blockquote><p class="mono src">' + esc(sg.by) + " · via " + esc(sg.channel) + " · " + (sg.forced ? "强制（例外）" : "常规") + "</p>" + (sg.forced && sg.forcedWhy ? '<p class="quietline">例外原因：' + esc(sg.forcedWhy) + "</p>" : "") +
        '<p class="quietline">归档结果：档案已归档，仍可打开；<code>deed session ' + esc(d.id) + "</code> 会让它重新变回活跃。</p>" +
        '<p class="quietline">这一段就是账本里的那条 sign 行：谁按的、什么时候、原话，都在账本上。</p></div></section></div>';
    }
    return '<section class="view view--under" aria-hidden="true"><header class="dhead"><span class="mono">' + esc(d.id) + "</span><h1>" + esc(d.name) + "</h1>" + tag(d.state) + "</header></section>" +
      '<div class="overlay"><section class="panel panel--sign" role="dialog" aria-modal="true" aria-labelledby="sgt">' + head +
      '<div class="panel__bd signwrap">' +
      '<div class="sealcol">' +
        '<button type="button" class="seal seal--big' + (gate.open ? "" : " seal--blocked") + '" data-seal aria-disabled="' + (!gate.open) + '" aria-label="' + (gate.open ? "按住 0.9 秒签收" : "签收不可用，先清缺口") + '"><span class="seal__ring" aria-hidden="true"></span><span class="seal__hex" aria-hidden="true">' + mk("seal") + '</span><span class="seal__t mono">' + (gate.open ? "按住 0.9 秒" : "先清缺口") + '</span></button>' +
        '<p class="sealhelp">' + (gate.open ? "按住闭合，松手取消：签收不能误触。" : "普通签收不可用：先清缺口。") + '<br><span class="quietline">' +
          (p.signBy === "agent"
            ? "这个工作区允许 agent 代签（deed settings sign user 可以收回）：代签仍然要过这一格，账本记 by:agent。"
            : "这是人的动作，agent 不能替你按。") + "</span></p>" +
        '<p class="hint" data-hint>可以写一句你认下的原话（可空）；签收记的是谁、什么时候。</p>' +
      "</div>" +
      '<div class="condcol">' +
        // 闸关着时先把闸自己那句话说出来：缺口为零却按不动，比有缺口更让人无从下手。
        '<p class="gate ' + (gate.open ? "gate--ok" : "gate--no") + '">' + mk(gate.open ? "accept" : "crack") + "<span>" + (gate.open ? "可以签收：每个段都关了，没有未结条目" : "还不能签收：" + (gate.blockers.length ? gate.blockers.length + " 项未完成" : (gate.why || "闸关着，理由没有交回来"))) + "</span></p>" +
        '<ul class="conds">' + d.segments.map((x) => '<li class="' + (x.status === "closed" ? "ok" : "no") + '">' + mk(x.status === "closed" ? "accept" : ST[x.status].m) + '<a href="' + sUrl(p, d, x) + '"><span class="mono">' + esc(x.id) + "</span><span>" + (x.status === "closed" ? "已关闭" : ST[x.status].l + "，未关闭") + "</span></a></li>").join("") +
          '<li class="' + (gate.open ? "ok" : "no") + '">' + mk(gate.open ? "accept" : "crack") + "<span>" + (gate.open ? "没有未结条目；延后/放弃已记原因" : gate.blockers.length ? "还有 " + gate.blockers.length + " 项没有结清" : esc(gate.why || "闸关着，理由没有交回来")) + "</span></li></ul>" +
        (gate.blockers.length ? '<details class="blockers" open><summary>逐项缺口 · 共 ' + gate.blockers.length + ' 项</summary><ul>' + gate.blockers.map((b) => '<li><a href="' + b.route + '">' + mk("crack") + "<span>" + esc(b.text) + "</span></a></li>").join("") + "</ul></details>" : "") +
        acceptance(p, d) +
        '<label class="lbl" for="signwords">签收原话</label><textarea id="signwords" class="wordsin" rows="2" placeholder="例：段闸这一层我认了：缺口逐条列，签收只由账本说话。"></textarea>' +
        (gate.open ? "" : '<details class="quiet force"><summary>例外：强制签收（面板上没有这一格）</summary><p class="quietline">还有没结清也收掉这一期，账本会标 <code>forced:true</code>，显示为「例外」。这条路径只在命令行上，而且要当事人明确要求 agent 代签——面板不替人做这个决定。</p><label class="lbl" for="forcereason">把这一句交给当事人确认，再让 agent 跑：</label><textarea id="forcereason" class="wordsin" rows="2" readonly>deed sign --force --words "这一期先收掉" --yes</textarea><div class="cmd"><code>deed sign --force --words "这一期先收掉" --yes</code><button type="button" data-copy="deed sign --force --words \"这一期先收掉\" --yes">复制</button></div></details>') +
        '<p class="quietline">按下去走 POST /gate，写一行 sign 进这一页的 .deed：by:user · via:panel。页面不改自己的状态：闸说不行，就把那句话原样给回。</p>' +
      "</div></div></section></div>";
  }

  /* ---------- 账本 ---------- */
  function viewLedger(r) {
    const p = r.project, list = eventsOf(p);
    if (!p.ledger)
      return '<section class="view" tabindex="-1"><header class="vhead"><h1>这个项目没有可读的账本</h1><p class="sub">' + esc(p.root) + ' 里没有 .deed，或者账本不在这一页手里。到那个根目录运行 <code>deed check --ledger</code> 看它在哪一行读不动。</p></header><p><a class="act" href="' + pUrl(p) + '">回项目 →</a></p></section>';
    const bad = p.ledger.bad[0];
    return '<section class="view view--ledger" tabindex="-1">' +
      '<header class="lhead"><h1>账本 ' + p.ledger.replayed + " / " + p.ledger.lines + ' 行可重放</h1><p class="mono lhead__f">' + esc(p.ledger.file) + "</p></header>" +
      (bad ? '<details class="badline" open><summary>' + mk("crack") + "第 " + bad.n + " 行读不动 · " + esc(bad.file) + ":" + bad.n + "</summary>" +
        "<code>" + esc(bad.excerpt) + '</code><p class="mono badline__e">' + esc(bad.error) + "</p><p class=\"quietline\">" + esc(bad.fix) + '</p><div class="cmd"><code>deed check --replay</code><button type="button" data-copy="deed check --replay">复制</button></div></details>' : "") +
      '<div class="tablewrap"><table class="ledger"><thead><tr><th>行</th><th>时刻</th><th>类型</th><th>动作</th><th>写者</th></tr></thead><tbody>' +
      list.map((e) => '<tr' + (e.demo ? ' class="demo"' : "") + '><td class="mono" title="' + attr(e.file || "") + '">' + esc((e.file || "").replace(/^ledger\\//u, "").replace(/\.jsonl$/u, "") + ":" + e.n) + '</td><td class="mono">' + esc(fmt(e.at)) + '</td><td class="mono k">' + esc(e.k) + '</td><td><a href="' + e.route + '">' + esc(e.act) + '</a></td><td class="mono">' + esc(e.by) + " · v" + e.v + "</td></tr>").join("") +
      (bad ? '<tr class="bad"><td class="mono">' + bad.n + '</td><td class="mono">·</td><td class="mono">坏行</td><td>' + esc(bad.error) + '</td><td class="mono">—</td></tr>' : "") +
      "</tbody></table></div>" +
      '<details class="quiet"><summary>项目健康 · 钩子 · 机制 · 声明</summary>' +
      p.health.map((g) => '<div class="qgroup"><h3>' + esc(g.group) + '</h3><ul>' + g.items.map((i) => '<li><a href="' + i.route + '">' + esc(i.text) + "</a></li>").join("") + "</ul></div>").join("") +
      '<p class="kvline"><span class="mono">适配器</span><span>' + (p.hooks ? esc(p.hooks.adapter || "—") + " · " + esc(p.hooks.note) : "账本里读不到钩子的连接状态") + "</span></p>" +
      '<p class="kvline"><span class="mono">机制</span><span>' + (p.mechanisms.length ? p.mechanisms.map((m) => esc(m.id + " " + (m.state === "on" ? "启用" : "未装"))).join(" · ") : "账本里没有启用记录") + "</span></p>" +
      '<p class="kvline"><span class="mono">声明</span><span>' + esc(p.declaration ? p.declaration.shape || "未声明" : "未声明（工作区模式）") + "</span></p>" +
      "</details></section>";
  }

  /* ---------- 领取：牵引线与交叉 ---------- */
  function tieSVG(p) {
    const claims = p.claims;
    const pk = (c) => c.paths[0].replace(/\/\*\*$/, "");
    const near = (a, b) => a === b || a.indexOf(b + "/") === 0 || b.indexOf(a + "/") === 0;
    const paths = [];
    claims.forEach((c) => {
      const key = pk(c);
      const hit = paths.find((g) => near(g.key, key));
      if (hit) { if (key.length < hit.key.length) hit.key = key; hit.claims.push(c); }
      else paths.push({ key, claims: [c] });
    });
    const workers = [];
    claims.forEach((c) => { if (workers.indexOf(c.worker) < 0) workers.push(c.worker); });
    const H = Math.max(230, 70 + paths.length * 74 + workers.length * 18);
    const taskY = (i) => 34 + i * 46;
    const pathY = (i) => 70 + i * 84;
    const workerY = (i) => 46 + i * Math.max(42, (H - 90) / Math.max(1, workers.length));
    const nodes = [];
    claims.forEach((c, i) => {
      const pi = paths.findIndex((x) => x.claims.indexOf(c) >= 0);
      const wi = workers.indexOf(c.worker);
      const bad = paths[pi].claims.some((c1) => paths[pi].claims.some((c2) => c1.worker !== c2.worker));
      nodes.push('<path class="tie__l' + (bad ? " tie__l--bad" : "") + '" d="M120 ' + taskY(i) + " C 190 " + taskY(i) + ", 190 " + pathY(pi) + ", 248 " + pathY(pi) + " C 316 " + pathY(pi) + ", 316 " + workerY(wi) + ", 388 " + workerY(wi) + '"/>');
      nodes.push('<circle class="tie__n" cx="120" cy="' + taskY(i) + '" r="2.4"/>');
      nodes.push('<text class="tie__t" x="0" y="' + (taskY(i) + 4) + '">' + esc(c.task) + "</text>");
    });
    paths.forEach((x, i) => {
      const bad = x.claims.some((c1) => x.claims.some((c2) => c1.worker !== c2.worker));
      nodes.push('<circle class="' + (bad ? "tie__x" : "tie__p") + '" cx="248" cy="' + pathY(i) + '" r="' + (bad ? 6.5 : 3) + '"/>');
      if (bad) nodes.push('<path class="tie__cross" d="M242 ' + (pathY(i) - 6.5) + " L254 " + (pathY(i) + 6.5) + " M254 " + (pathY(i) - 6.5) + " L242 " + (pathY(i) + 6.5) + '"/>');
      nodes.push('<text class="' + (bad ? "tie__pt tie__pt--bad" : "tie__pt") + '" x="248" y="' + (pathY(i) + 22) + '" text-anchor="middle">' + esc(x.key) + "</text>");
      if (bad) nodes.push('<text class="tie__bad" x="248" y="' + (pathY(i) + 37) + '" text-anchor="middle">两条活都领了它</text>');
    });
    workers.forEach((w, i) => {
      nodes.push('<text class="tie__w" x="400" y="' + (workerY(i) + 4) + '">' + esc(w) + "</text>");
      nodes.push('<circle class="tie__n" cx="388" cy="' + workerY(i) + '" r="2.4"/>');
    });
    return '<svg class="tie" viewBox="0 0 470 ' + H + '" role="img" aria-label="领取牵引：条目经允许路径连到 worker；同一条路径被两条活领取处打叉">' + nodes.join("") + "</svg>";
  }

  function viewClaims(r) {
    const p = r.project, conflicts = claimConflicts(p);
    const rows = p.claims.map((c) => {
      const d = dos(p, c.dossier), sg = seg(d, c.seg), t = tsk(sg, c.task);
      const bad = conflicts.some((x) => x[0].task === c.task || x[1].task === c.task);
      return '<li class="claim' + (bad ? " claim--bad" : "") + '"><a href="' + tUrl(p, d, sg, c.task) + '">' +
        '<span class="claim__l1"><span class="mono claim__t">' + esc(c.task) + '</span><span class="claim__n">' + esc(t ? t.title : "") + "</span></span>" +
        '<span class="claim__l2"><span class="mono claim__w">' + esc(c.worker) + '</span><code class="claim__p">' + esc(c.paths.join(" ")) + "</code></span>" +
        '<span class="claim__l3"><span class="mono claim__a">' + esc(hours(c.at) >= 12 ? "已领取 " + since(c.at) + "，未交付" : "已领取 " + since(c.at)) + "</span>" + (bad ? tag("conflict") : "") + "</span></a></li>";
    }).join("");
    return '<section class="view view--claims" tabindex="-1">' +
      '<header class="shead"><span class="mono shead__id">领取</span><h1>谁在做，哪里撞上</h1><span class="mono shead__c">' + p.claims.length + " 项在手 · " + conflicts.length + " 处路径冲突</span></header>" +
      '<div class="claimgrid"><div class="tieface">' + tieSVG(p) +
        (conflicts.length ? '<p class="focus__foot">' + conflicts.map((c) => esc(c[0].task + " 与 " + c[1].task + " 同时领取 " + c[0].paths[0].replace(/\/\*\*$/, ""))).join("；") + "。写侧不会替你挑，先 release 一个。</p>" : '<p class="focus__foot">没有交叠：每条路径只有一条活在写。</p>') +
      '</div><div class="claimlist"><ul class="claims">' + rows + "</ul></div></div>" +
      '<p class="footline">' + (p.packages.length ? "已派发未领取：" + p.packages.map((k) => esc(k.label + " → " + k.to + "（" + fmt(k.at) + "）")).join("；") + "。" : "账本里没有已派发的任务包；生效的是条目领取与交付。") + "</p>" +
      "</section>";
  }

  /* ---------- 搜索 ---------- */
  function viewSearch(q) {
    const from = new URLSearchParams((location.hash.split("?")[1] || "")).get("from") || "#/";
    const ql = (q || "").toLowerCase();
    const hit = (...xs) => ql.length > 0 && xs.join(" ").toLowerCase().indexOf(ql) >= 0;
    const groups = [];
    D.projects.forEach((p) => {
      const ds = [], ss = [], ts = [], tk = [], rv = [], dv = [];
      if (hit(p.id, p.name, p.root, p.goal || "")) ds.push({ route: pUrl(p), kind: p.id, title: p.id + " " + p.name, sub: p.root, state: p.state });
      (p.dossiers || []).forEach((d) => {
        if (hit(d.id, d.name, d.goal)) ds.push({ route: dUrl(p, d), kind: d.id, title: d.name, sub: d.goal, state: d.state });
        d.talk.forEach((x) => { if (x.text && hit(x.text)) tk.push({ route: dUrl(p, d) + "?sec=talk", kind: "原文", title: "第 " + x.round + " 轮 · " + x.by, sub: x.text, state: null }); });
        d.segments.forEach((s) => {
          if (hit(s.id, ST[s.status].l)) ss.push({ route: sUrl(p, d, s), kind: s.id, title: ST[s.status].l, sub: (s.gap || [])[0] || "", state: s.status });
          s.tasks.forEach((t) => {
            if (hit(t.id, t.title, t.criteria, t.claim && t.claim.worker, t.claim && t.claim.paths.join(" "))) ts.push({ route: tUrl(p, d, s, t), kind: t.id, title: t.title, sub: t.criteria, state: t.status });
            (t.deliveries || []).forEach((x) => { if (hit(t.id, t.title, x.by, x.words, x.changed.join(" "), x.ran ? x.ran.cmd : "")) dv.push({ route: tUrl(p, d, s, t), kind: t.id, title: "交付 · " + x.by + " · " + fmt(x.at), sub: x.changed.join(" "), state: x.rejected ? "voided" : "delivered" }); });
          });
        });
        d.reviews.forEach((x) => { if (hit(x.id, x.seg, x.by, (x.findings || []).map((f) => f.text).join(" "))) rv.push({ route: rUrl(p, d, x), kind: x.id, title: "审查 " + (x.verdict ? ST[x.verdict].l : "清单"), sub: (x.findings || []).map((f) => f.text).join("；"), state: x.voided ? "voided" : x.stale ? "stale" : x.state }); });
      });
      groups.push({ name: "项目与档案", items: ds }, { name: "段", items: ss }, { name: "条目", items: ts }, { name: "交付", items: dv }, { name: "原文", items: tk }, { name: "审查", items: rv });
    });
    const live = groups.filter((g) => g.items.length);
    return '<div class="overlay overlay--top" data-overlay="search"><div class="search">' +
      '<div class="search__in"><span class="mono">/</span><input id="q" type="search" value="' + attr(q || "") + '" placeholder="编号、名字、目标、标准、原文、审查" aria-label="搜索账本投影"><a class="search__x mono" href="' + attr(from) + '">Esc</a></div>' +
      '<div class="search__bd">' + (ql.length === 0 ? '<p class="empty">输入就开始检索。文本检索，不假装语义。</p>' + quickProjects() :
        live.length ? live.map((g) => '<section class="sgroup"><h3>' + esc(g.name) + ' <span class="mono">' + (g.items.length > 5 ? "前 5 / 共 " + g.items.length : g.items.length) + "</span></h3><ul>" + g.items.slice(0, 5).map((i) => '<li><a href="' + i.route + '" data-result><span class="mono">' + esc(i.kind) + '</span><span class="sg__t">' + esc(i.title) + '</span><span class="sg__s mono">' + esc(i.sub || "") + "</span>" + (i.state ? tag(i.state) : "") + "</a></li>").join("") + "</ul></section>").join("") : '<p class="empty">没有命中。</p>') + "</div>" +
      '<p class="search__f mono">Enter 打开第一条 · Esc 关闭</p></div></div>';
  }

  /* ---------- 渲染 ---------- */
  const DEPTH = { hub: 0, project: 1, shelf: 2, dossier: 2, segment: 3, task: 4, review: 4, sign: 3, ledger: 1, claims: 1 };
  let lastPath = null, lastDepth = 0;

  function stageOf(r) {
    if (r.project && r.project.state === "missing" && r.name !== "project" && r.name !== "missingProject") return viewMissing(r.project, r);
    if (r.name === "search") {
      const from = r.q.get("from");
      if (from) { const bg = parse(from); if (bg.name !== "search") return stageOf(bg); }
      return viewHub(r);
    }
    if (r.name === "hub") return viewHub(r);
    if (r.name === "project") return viewProject(r);
    if (r.name === "missingProject") return missingProject(r);
    if (r.name === "shelf") return viewShelf(r);
    if (r.name === "dossier") return viewDossier(r);
    if (r.name === "segment" || r.name === "task" || r.name === "missingTask") return viewSegment(r);
    if (r.name === "review") return viewReview(r);
    if (r.name === "sign") return viewSign(r);
    if (r.name === "ledger") return viewLedger(r);
    if (r.name === "claims") return viewClaims(r);
    if (r.name === "missingDossier") return missingDossier(r);
    if (r.name === "missingSegment") return missingSegment(r);
    if (r.name === "missingRoute") return missingRoute(r);
    return '<section class="view" tabindex="-1"><header class="vhead"><p class="kicker">账本</p><h1>没有这个对象</h1><p class="sub">链接里的编号对不上，可能已经被删掉或改名。</p></header><p><a class="act" href="#/">回所有项目 →</a></p></section>';
  }
  function quickProjects(except) {
    const ps = D.projects.filter((p) => p.id !== except).slice(0, 3);
    if (!ps.length) return "";
    return '<div class="quick"><p class="quick__h">可以去这些项目</p><div class="quick__list">' +
      ps.map((p) => '<a href="' + pUrl(p) + '"><span class="mono">' + esc(p.id) + '</span>' + esc(p.name) + '<span class="mono quick__s">' + esc(ST[p.state].l) + '</span></a>').join("") +
      "</div></div>";
  }
  function missingProject(r) {
    return '<section class="view" tabindex="-1"><header class="vhead"><p class="kicker">所有项目</p><h1>没有这个项目</h1><p class="sub">编号 ' + esc(r.projectId || "") + ' 对不上，或它已从登记表移除。</p></header><p><a class="act" href="#/">回所有项目 →</a></p>' + quickProjects(r.projectId) + "</section>";
  }
  function missingDossier(r) {
    return '<section class="view" tabindex="-1"><header class="vhead"><p class="kicker">' + esc(r.project.name) + '</p><h1>账本里没有这份档案</h1><p class="sub">' + esc(r.dossierId || "") + ' 不在这个项目的账本里。</p></header><p><a class="act" href="' + pUrl(r.project) + '">回项目 →</a></p></section>';
  }
  function missingSegment(r) {
    return '<section class="view" tabindex="-1"><header class="vhead"><p class="kicker">' + esc(r.project.name) + ' · ' + esc(r.dossier.id) + '</p><h1>账本里没有这一段</h1><p class="sub">' + esc(r.segmentId || "") + ' 不在 ' + esc(r.dossier.name) + ' 的账本里。</p></header><p><a class="act" href="' + dUrl(r.project, r.dossier) + '">回档案 →</a></p></section>';
  }
  function missingRoute(r) {
    return '<section class="view" tabindex="-1"><header class="vhead"><p class="kicker">地址</p><h1>没有这个地址</h1><p class="sub">#/' + esc((r.path || "").replace(/^[/]/, "")) + ' 不是面板认识的对象。</p></header><p><a class="act" href="#/">回所有项目 →</a></p><p class="quick__h">也可以用 / 搜索项目、档案、条目。</p></section>';
  }

  function errorPage(r, err) {
    const back = r.project ? pUrl(r.project) : "#/";
    return '<section class="view" tabindex="-1"><header class="vhead"><p class="kicker">读不到</p><h1>这一页暂时打不开</h1><p class="sub">' + esc(err && err.message ? err.message : String(err)) + '</p></header><p><a class="act" href="' + back + '">回' + (r.project ? '项目' : '所有项目') + ' →</a></p><p class="quick__h">这不是空项目：当前页面的数据没有读出来。</p></section>';
  }

  function render() {
    const r = parse();
    r.path = (location.hash || "").replace(/^#/, "") || "/";
    const sec = r.q.get("sec");
    let stage = "";
    let dock = "";
    try {
      stage = stageOf(r);
      if (r.name === "search") stage += viewSearch(r.q.get("q") || "");
      if (r.name === "task" && r.task) dock = dockTask(r);
      else if (r.name === "segment" && r.q.get("reasons")) dock = dockReasons(r);
    } catch (err) {
      console.error(err);
      stage = errorPage(r, err);
    }
    const root = document.getElementById("root");
    root.innerHTML =
      hud(r) +
      '<div class="frame' + (dock ? " has-dock" : "") + '">' + rail(r) + '<main class="stage" id="stage">' + stage + "</main>" + (dock ? '<aside class="dock" aria-label="详情">' + dock + "</aside>" : "") + "</div>" +
      '<footer class="strip mono"><span>' + (r.project ? esc(r.project.id) + " · " + esc(r.project.name) : "所有项目") + '</span><span class="strip__keys">Tab 走位 · Enter 打开 · Esc 收起 · / 搜索</span><span>' + esc(ZONE) + " · 账本只读，唯一的写是签收</span></footer>";

    const panel = root.querySelector(".panel");
    const dockEl = root.querySelector(".dock");
    const view = root.querySelector(".view:not(.view--under)");
    if (r.path !== lastPath) {
      if (panel) { panel.tabIndex = -1; panel.focus({ preventScroll: true }); }
      else if (dockEl) { dockEl.tabIndex = -1; dockEl.focus({ preventScroll: true }); }
      else if (view) { view.classList.add("depth"); view.focus({ preventScroll: true }); }
      const depth = DEPTH[r.name] == null ? 1 : DEPTH[r.name];
      document.body.dataset.dir = depth >= lastDepth ? "in" : "up";
      lastDepth = depth;
      if (!panel && !reduced()) pulseTo(root.querySelector(".dial, .bays, .planfield, .field") || view);
    }
    lastPath = r.path;
    document.body.dataset.view = r.name;
    document.documentElement.dataset.overflow =
      document.documentElement.scrollHeight > window.innerHeight + 1 || document.body.scrollHeight > window.innerHeight + 1 ? "yes" : "no";
    bindCopy();
    wireHovers();
    bindSkip();
    if (r.name === "sign") bindSeal(r);
    bindBulk(r);
    if (r.name === "search") { const i = document.getElementById("q"); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
  }

  /* 新事件从轨道落到对象：只脉冲一次。 */
  function pulseTo(el) {
    if (!el) return;
    const railEl = document.querySelector(".rail");
    if (!railEl) return;
    const a = railEl.getBoundingClientRect(), b = el.getBoundingClientRect();
    const x0 = a.right - 2, y0 = a.top + a.height * 0.42;
    const x1 = b.left + Math.min(44, b.width * 0.25), y1 = b.top + Math.min(56, b.height * 0.4);
    const dot = document.createElement("span");
    dot.className = "shot";
    dot.style.left = x0 + "px";
    dot.style.top = y0 + "px";
    document.body.appendChild(dot);
    dot.animate(
      [{ transform: "translate(0,0) scale(.5)", opacity: 0 },
       { transform: "translate(" + (x1 - x0) * 0.35 + "px," + ((y1 - y0) * 0.35 - 14) + "px) scale(1)", opacity: 1, offset: 0.3 },
       { transform: "translate(" + (x1 - x0) + "px," + (y1 - y0) + "px) scale(.8)", opacity: 1, offset: 0.82 },
       { transform: "translate(" + (x1 - x0) + "px," + (y1 - y0) + "px) scale(2.4)", opacity: 0 }],
      { duration: 460, easing: "cubic-bezier(.2,.8,.15,1)" }
    ).onfinish = () => {
      dot.remove();
    };
  }

  /* ---------- 交互 ---------- */
  function toast(m) {
    let t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; document.body.appendChild(t); }
    t.textContent = m; t.classList.add("on");
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("on"), 2400);
  }
// 批量签收：勾上的那几期一起过闸。一次 POST 写 N 条 sign；有一条签不成，整批不写，
  // 把闸那句话原样交回来（面板不加判断，只说账本说的话）。
  function bindBulk(r) {
    const btn = document.querySelector('[data-bulk]');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const ids = [...document.querySelectorAll('.bulkpick:checked')].map((one) => one.value);
      const ta = document.getElementById('bulkwords');
      if (ids.length === 0) { toast('一份也没勾'); return; }
      btn.disabled = true;
      fetch(SITE + 'gate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'sign', sessions: ids, words: (ta && ta.value || '').trim() }),
      })
        .then((res) => res.json().then((a) => ({ ok: res.ok && a.ok, why: a.why, signed: a.signed })))
        .then((a) => {
          if (a.ok) { toast('签收写进账本 · ' + (a.signed || []).join('、')); refresh(); return; }
          btn.disabled = false;
          toast('没有写账本：' + (a.why || '闸不许'));
        })
        .catch(() => { btn.disabled = false; toast('请求没到'); });
    });
  }

  // Tab 的第一站是「跳到主画面」。它的 href 从前写成 #stage——那是给屏幕阅读器的锚点，
  // 但这一页的 hash 是路由器：按下去会被当成一条地址，落到「没有这个地址」。
  // 现在只把焦点送到主视图，地址不动。
  function bindSkip() {
    const link = document.querySelector(".skip");
    if (!link) return;
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const view = document.querySelector(".stage .view") || document.getElementById("stage");
      if (!view) return;
      view.tabIndex = -1;
      view.focus();
      view.scrollIntoView({ block: "start" });
    });
  }

  function bindCopy() {
    document.querySelectorAll("[data-copy]").forEach((b) => {
      if (b._b) return; b._b = true;
      b.addEventListener("click", async (e) => {
        e.preventDefault(); e.stopPropagation();
        const text = b.getAttribute("data-copy");
        let ok = false;
        try { await navigator.clipboard.writeText(text); ok = true; } catch (_) {}
        if (!ok) {
          const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
          document.body.appendChild(ta); ta.select();
          try { ok = document.execCommand("copy"); } catch (_) {}
          ta.remove();
        }
        toast(ok ? "已复制 · 命令不写账本，执行在 agent 那侧" : "浏览器拦住了复制：手动选中即可");
      });
    });
  }
  function bindSeal(r) {
    const btn = document.querySelector("[data-seal]");
    if (!btn) return;
    const gate = signState(r.project, r.dossier);
    const ta = document.getElementById("signwords"), hint = document.querySelector("[data-hint]"), d = r.dossier;
    let raf = 0, t0 = 0, done = false;
    // 签收只有一条路：POST /gate。页面不写状态——成了就按账本重画，没成就把闸那句话原样说出来。
    const complete = () => {
      const v = (ta && ta.value || "").trim();
      // 话是可选的：签收本身是「谁、什么时候」这件事，原话是给人看的注脚。
      //（从前要求「至少 4 个字」，把一次确认变成了一道填字题。）
      done = true;
      btn.classList.add("holding");
      fetch(SITE + "gate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "sign", words: v, session: d.id })
      })
        .then((res) => res.json().then((answer) => ({ ok: res.ok && answer.ok, why: answer.why })))
        .then((answer) => {
          // 不整页刷新：账本变了，/events 会推一条 change，refresh() 用同一套判断重画。
          if (answer.ok) { toast("签收写进账本 · 跟着账本重画"); refresh(); return; }
          done = false;
          btn.classList.remove("holding");
          btn.style.setProperty("--p", "0");
          refuse(answer.why || "闸不许这一次签收");
          toast("没有写账本：" + (answer.why || "闸不许"));
        })
        .catch(() => { done = false; btn.classList.remove("holding"); refuse("面板没连上"); });
    };
    const refuse = (msg) => {
      btn.classList.add("refuse"); setTimeout(() => btn.classList.remove("refuse"), 420);
      if (hint) { hint.textContent = msg; hint.classList.add("bad"); }
    };
    const tick = () => {
      const v = Math.min(1, (performance.now() - t0) / 900);
      btn.style.setProperty("--p", String(v));
      if (v >= 1) { cancelAnimationFrame(raf); complete(false, null); } else raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (done) return;
      if (!gate.open) {
        refuse("还有 " + gate.blockers.length + " 项未完成；要收掉这一期，请用下方「强制签收」并写原因。");
        const first = document.querySelector(".blockers a");
        if (first) first.focus();
        return;
      }
      // 话是可选的：签收记的是谁、什么时候。这里从前还挡着「至少 4 个字」——
      // 一半改过、一半没改，空着写的人会以为签收有字数门槛。
      t0 = performance.now(); btn.classList.add("holding"); tick();
    };
    const cancel = () => { cancelAnimationFrame(raf); btn.classList.remove("holding"); if (!done) btn.style.setProperty("--p", "0"); };
    btn.addEventListener("pointerdown", (e) => { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch (_) {} start(); });
    ["pointerup", "pointercancel", "pointerleave"].forEach((k) => btn.addEventListener(k, cancel));
    btn.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); start(); } });
    btn.addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); cancel(); } });
    if (ta) ta.addEventListener("input", () => { if (hint) hint.classList.remove("bad"); });
    // 强制签收在面板上没有那一格：账本只收 /gate 的 sign，代签是命令行上当事人明确要求的那一步。
  }

  function openSearch() {
    if (/search/.test(location.hash)) { const i = document.getElementById("q"); if (i) i.focus(); return; }
    const from = location.hash || "#/";
    location.hash = "#/search?q=&from=" + encodeURIComponent(from);
  }
  document.addEventListener("keydown", (e) => {
    const tag = (document.activeElement || {}).tagName || "";
    const typing = tag === "INPUT" || tag === "TEXTAREA";
    const skinOpt = e.target.closest && e.target.closest("[data-theme-set]");
    if (skinOpt && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); applyTheme(skinOpt.getAttribute("data-theme-set")); return; }
    if (e.key === "/" && !typing) { e.preventDefault(); openSearch(); return; }
    const themeMenu = document.querySelector(".theme__menu:not([hidden])");
    if (themeMenu && ["ArrowDown", "ArrowUp", "Home", "End"].indexOf(e.key) >= 0) {
      e.preventDefault();
      const opts = Array.from(themeMenu.querySelectorAll(".theme__opt"));
      const at = opts.indexOf(document.activeElement);
      const next = e.key === "Home" ? 0 : e.key === "End" ? opts.length - 1 : e.key === "ArrowDown" ? (at + 1 + opts.length) % opts.length : (at - 1 + opts.length) % opts.length;
      if (opts[next]) opts[next].focus();
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      const openMenu = document.querySelector(".theme__menu:not([hidden])");
      if (openMenu) {
        closeTheme();
        const btn = document.querySelector('[data-act="theme"]');
        if (btn) btn.focus();
        return;
      }
      if (document.querySelector("[data-overlay]")) { const u = up(parse()); if (u) location.hash = u; return; }
      const r = parse();
      if (r.q && (r.q.get("phase") || r.q.get("sec") || r.q.get("reasons"))) { location.hash = location.hash.split("?")[0]; return; }
      const u = up(r); if (u) location.hash = u;
      return;
    }
    if (e.key === "Enter" && document.querySelector("[data-overlay]")) {
      const first = document.querySelector("[data-result]");
      if (first && tag !== "TEXTAREA") { e.preventDefault(); location.hash = first.getAttribute("href"); }
    }
  });

  document.addEventListener("input", (e) => {
    if (!e.target || e.target.id !== "q") return;
    const v = e.target.value;
    const from = new URLSearchParams((location.hash.split("?")[1] || "")).get("from"); history.replaceState(history.state, "", "#/search?q=" + encodeURIComponent(v) + (from ? "&from=" + encodeURIComponent(from) : ""));
    const bd = document.querySelector(".search__bd");
    if (!bd) return;
    const tmp = document.createElement("div");
    tmp.innerHTML = viewSearch(v);
    bd.innerHTML = tmp.querySelector(".search__bd").innerHTML;
    const i = document.getElementById("q");
    if (i) { i.value = v; i.focus(); i.setSelectionRange(v.length, v.length); }
  });

  document.addEventListener("click", (e) => {
    const tb = e.target.closest('[data-act="theme"]');
    if (tb) {
      e.preventDefault();
      const menu = tb.parentElement.querySelector(".theme__menu");
      const willOpen = menu.hidden;
      closeTheme();
      if (willOpen) {
        menu.hidden = false;
        tb.setAttribute("aria-expanded", "true");
        const first = menu.querySelector(".theme__opt[aria-checked='true']") || menu.querySelector(".theme__opt");
        if (first) first.focus();
      }
      return;
    }
    const opt = e.target.closest("[data-theme-set]");
    if (opt) { e.preventDefault(); applyTheme(opt.getAttribute("data-theme-set")); return; }
    if (!e.target.closest(".theme")) closeTheme();
    if (e.target.closest('[data-act="search"]')) { e.preventDefault(); openSearch(); return; }
    if (e.target.closest('[data-act="reasons"]')) { const r = parse(); location.hash = sUrl(r.project, r.dossier, r.segment) + "?reasons=1"; return; }
    const res = e.target.closest("[data-result]");
    if (res) { e.preventDefault(); location.hash = res.getAttribute("href"); return; }
    const ov = document.querySelector("[data-overlay]");
    if (ov && e.target === ov) { const u = up(parse()); if (u) location.hash = u; }
  });

  /* ---------- 活的：账本一动，页面自己跟上 ---------- */
  // 从前页面只在打开那一刻读一次 data.js：agent 改完账本，人得整页刷新才看得见变化。
  // 服务端早就有 /events 这条 SSE（hello 带代码指纹、change 带条数、broken 带理由），
  // 页面这一侧一直没接。这里只做三件事：换代了整页重来、账本变了重新取那一份数据、
  // 有人在输入时不打断。渲染仍是同一个 render()，所以「刷新前」与「刷新后」是同一套判断。
  let refreshing = false;
  function live() {
    if (!window.EventSource) return;
    // 打印、截图、无头核对时不要那条常开的流：/pulse/?live=off 只是把这一页按此刻画出来。
    // 有它在，无头浏览器等不到「网络空闲」，一页永远 dump 不完。
    if (new URLSearchParams(location.search).get("live") === "off") return;
    let build = null;
    const es = new EventSource(SITE + "events");
    es.addEventListener("hello", (e) => {
      let stamp = null;
      try { stamp = JSON.parse(e.data).build ?? null; } catch (_) {}
      if (build && stamp && stamp !== build) { location.reload(); return; }
      build = stamp;
    });
    es.addEventListener("broken", (e) => toast("账本有一行读不动：" + e.data));
    es.addEventListener("change", () => {
      const el = document.activeElement;
      const busy = el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA") && String(el.value || "").length > 0;
      if (busy) return;
      refresh();
    });
  }
  // 取一份新的 data.js 再走同一个 render：模型快照与首屏那份由同一个 modelOf 生成，
  // 所以「页面刷新」不会读出一个命令面读不到的状态。
  function refresh() {
    if (refreshing) return;
    refreshing = true;
    const stageEl = document.querySelector(".stage");
    const keep = [document.documentElement.scrollTop || 0, stageEl ? stageEl.scrollTop : 0];
    fetch(SITE + "pulse/data.js?t=" + Date.now(), { cache: "no-store" })
      .then((res) => res.text())
      .then((text) => {
        const next = JSON.parse(text.replace(/^window\.DEED\s*=\s*/u, "").replace(/;\s*$/u, ""));
        for (const key of Object.keys(D)) delete D[key];
        Object.assign(D, next);
        render();
        document.documentElement.scrollTop = keep[0];
        const again = document.querySelector(".stage");
        if (again) again.scrollTop = keep[1];
      })
      .catch(() => {})
      .finally(() => { refreshing = false; });
  }

  window.addEventListener("hashchange", render);
  if (!location.hash) location.replace("#/");
  render();
  live();
})();
