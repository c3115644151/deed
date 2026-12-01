// page: 一页 HTML 自带的样式与浏览器脚本——两段都是纯字符串，服务端不在这里判断。
// 样式回答「这一页长什么样」，脚本回答「这一页在浏览器里怎么动」；
// 渲染只在拼页时把它们原样嵌进去，所以它们的字节就是页面的一部分，不许改。
// 放在 board/render/ 之外，是因为分支数上限管的是判断，不管这类成段的字面量。

export const STYLE = `<style>
:root {
  --void: #06080a; --panel: #0e1318; --panel2: #121922; --sunk: #0a0f14;
  --line: #1e2831; --line2: #2c3a46; --ink: #e2e9f0; --dim: #6f8090;
  --signal: #35e0cf; --warn: #f2b455; --fail: #e35d5d; --ghost: rgba(53,224,207,.06);
  --disp: "Bahnschrift SemiCondensed", "Bahnschrift", "Segoe UI Variable Display", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif;
  --mono: "Cascadia Mono", "Consolas", "Microsoft YaHei UI", monospace;
}
html[data-theme="light"] {
  --void: #e9eef2; --panel: #ffffff; --panel2: #f3f7fa; --sunk: #eef2f5;
  --line: #bcc9d5; --line2: #93a6b6; --ink: #0b1218; --dim: #4a5a6a;
  --signal: #0b7f78; --warn: #8f6109; --fail: #b03a3a; --ghost: rgba(11,127,120,.05);
}
* { box-sizing: border-box; }
html { scrollbar-width: thin; scrollbar-color: var(--line2) transparent; }
::-webkit-scrollbar { width: 9px; height: 9px; }
::-webkit-scrollbar-track { background: var(--void); }
::-webkit-scrollbar-thumb { background: var(--line2); border: 2px solid var(--void); }
html { -webkit-text-size-adjust: 100%; }
body {
  margin: 0; background-color: var(--void); color: var(--ink);
  font-family: var(--disp); font-size: 15px; line-height: 1.52;
  background-image:
    linear-gradient(rgba(255,255,255,.019) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255,255,255,.019) 1px, transparent 1px),
    radial-gradient(1100px 520px at 12% -12%, var(--ghost), transparent 62%);
  background-size: 100% 27px, 27px 100%, auto;
}
html[data-theme="light"] body {
  background-image:
    linear-gradient(rgba(9,18,26,.035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(9,18,26,.035) 1px, transparent 1px),
    radial-gradient(1100px 520px at 12% -12%, var(--ghost), transparent 62%);
}
.frame { max-width: 1240px; margin: 0 auto; padding: 0 34px 96px; }

/* ------------------------------------------------------------------- hud */
.hud {
  position: relative; display: flex; align-items: center; gap: 30px;
  padding: 14px 0 12px; border-bottom: 1px solid var(--line2); overflow: hidden;
}
.hud::after {
  content: ""; position: absolute; left: 0; bottom: 0; width: 190px; height: 1px;
  background: linear-gradient(90deg, transparent, var(--signal), transparent);
  animation: sweep 7s linear infinite; opacity: .85;
}
@keyframes sweep { 0% { transform: translateX(-200px); } 100% { transform: translateX(1240px); } }
.brand { display: flex; align-items: baseline; gap: 10px; position: relative; }
.glyph { width: 9px; height: 9px; border: 1px solid var(--signal); transform: rotate(45deg); align-self: center; box-shadow: 0 0 8px var(--ghost); }
.name { font-family: var(--disp); font-size: 23px; letter-spacing: .34em; line-height: 1; }
.sub { font-family: var(--mono); font-size: 9px; letter-spacing: .3em; text-transform: uppercase; color: var(--dim); }
.statebox { display: flex; align-items: baseline; gap: 9px; padding-left: 18px; border-left: 1px solid var(--line2); }
.statebox .k { font-family: var(--mono); font-size: 9px; letter-spacing: .3em; text-transform: uppercase; color: var(--dim); }
.statebox .v { font-family: var(--disp); font-size: 19px; letter-spacing: .3em; font-weight: 500; }
.reads { display: flex; gap: 18px; margin-left: auto; font-family: var(--mono); font-size: 10px; color: var(--dim); letter-spacing: .12em; }
.read b { color: var(--ink); font-weight: 500; }
.tools { display: flex; gap: 6px; }
.tool {
  font-family: var(--mono); font-size: 9.5px; letter-spacing: .12em; color: var(--dim);
  background: transparent; border: 1px solid var(--line2); padding: 4px 9px; cursor: pointer;
  clip-path: polygon(0 0, calc(100% - 7px) 0, 100% 7px, 100% 100%, 7px 100%, 0 calc(100% - 7px));
}
.tool:hover { color: var(--signal); border-color: var(--signal); }
.tool[aria-pressed="true"] { color: var(--void); background: var(--signal); border-color: var(--signal); }
.notice {
  margin: 12px 0 0; padding: 7px 12px; font-family: var(--mono); font-size: 11px; color: var(--warn);
  border-left: 2px solid var(--warn); background: color-mix(in srgb, var(--warn) 7%, transparent);
}

/* ---------------------------------------------------------------- states */
.rail { display: flex; align-items: stretch; margin-top: 18px; border: 1px solid var(--line2); background: var(--panel); }
.tab {
  flex: 1 1 0; display: grid; grid-template-columns: 12px auto 1fr; align-items: center; gap: 10px;
  padding: 12px 16px; background: transparent; border: 0; border-right: 1px solid var(--line);
  color: var(--dim); font-family: var(--disp); cursor: pointer; text-align: left;
  transition: background .18s ease, color .18s ease;
}
.tab:last-of-type { border-right: 0; }
.tmark { width: 7px; height: 7px; border: 1px solid currentColor; transform: rotate(45deg); justify-self: center; }
.tname { font-size: 15px; letter-spacing: .24em; color: var(--ink); }
.tcount { font-family: var(--mono); font-size: 10px; letter-spacing: .1em; justify-self: end; color: var(--dim); }
.tab:hover { background: var(--panel2); }
.tab.on { background: linear-gradient(180deg, color-mix(in srgb, var(--signal) 9%, transparent), transparent 70%); color: var(--signal); box-shadow: inset 0 -2px 0 var(--signal); }
.tab.on .tname { color: var(--signal); }
.tab.on .tmark { background: var(--signal); border-color: var(--signal); animation: pulse 2.6s ease-in-out infinite; }
@keyframes pulse { 0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--signal) 55%, transparent); } 50% { box-shadow: 0 0 0 5px transparent; } }
.arrow { width: 0; height: 0; align-self: center; border-left: 5px solid var(--line2); border-top: 4px solid transparent; border-bottom: 4px solid transparent; margin: 0 -3px 0 9px; }

/* ------------------------------------------------------------- directive */
.directive {
  display: flex; flex-direction: column; gap: 0;
  margin-top: 14px; padding: 14px 20px 15px; background: var(--panel);
  border-left: 2px solid var(--signal); border-top: 1px solid var(--line);
  border-right: 1px solid var(--line); border-bottom: 1px solid var(--line);
  position: relative;
}
.directive::before { content: ""; position: absolute; top: 0; right: 0; width: 26px; height: 26px; border-top: 1px solid var(--line2); border-right: 1px solid var(--line2); }
.dlabel { font-family: var(--mono); font-size: 9px; letter-spacing: .3em; text-transform: uppercase; color: var(--dim); }
.dtop { display: flex; gap: 16px; align-items: baseline; }
.dwho { font-family: var(--mono); font-size: 10px; letter-spacing: .26em; text-transform: uppercase; color: var(--signal); }
.directive[data-who="user"] .dwho { color: var(--warn); }
.directive[data-who="user"] { border-left-color: var(--warn); }
.debt { margin-left: auto; font-family: var(--mono); font-size: 9.5px; letter-spacing: .14em; color: var(--warn); }
.dwhat { margin: 8px 0 0; font-family: var(--disp); font-size: 21px; line-height: 1.32; letter-spacing: .01em; max-width: 44em; text-wrap: pretty; }
.dnote {
  margin: 5px 0 0; font-size: 12.5px; line-height: 1.5; max-width: 84ch;
  color: color-mix(in srgb, var(--ink) 66%, var(--dim));
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.dline { margin-top: 11px; display: flex; }
.dline .cmd { flex: 1 1 auto; }
.cmd {
  display: inline-block; max-width: 100%; min-width: 0; text-align: left; white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; cursor: pointer;
  font-family: var(--mono); font-size: 11.5px; line-height: 1.45; color: var(--ink);
  background: var(--sunk); border: 1px solid var(--line2); padding: 8px 11px;
  clip-path: polygon(0 0, calc(100% - 9px) 0, 100% 9px, 100% 100%, 0 100%);
}
.cmd .sig { color: var(--signal); margin-right: 7px; }
.cmd:hover { border-color: var(--signal); color: var(--signal); }

/* ------------------------------------------------------------------ main */
.screens { margin-top: 20px; }
/* 这一屏的目录：贴在屏头下面，滚到哪儿都点得到 */
.snips {
  position: sticky; top: 58px; z-index: 12; display: flex; flex-wrap: nowrap; align-items: center; gap: 6px;
  overflow-x: auto; scrollbar-width: thin; overscroll-behavior-x: contain;
  margin: 10px 0 0; padding: 7px 0; background: color-mix(in srgb, var(--void) 90%, transparent);
  backdrop-filter: blur(6px); border-bottom: 1px solid var(--line);
}
.snlabel { font-family: var(--mono); font-size: 10px; letter-spacing: .18em; color: var(--dim); margin-right: 4px; }
.snip {
  display: inline-flex; align-items: baseline; gap: 5px; padding: 3px 8px; border: 1px solid var(--line2);
  color: var(--ink); text-decoration: none; font-family: var(--mono); font-size: 11px; letter-spacing: .04em;
  background: var(--panel);
}
.snip:hover { border-color: var(--signal); color: var(--signal); }
.snip i { font-style: normal; font-size: 10px; color: var(--dim); }
.snip[hidden] { display: none; }
.find {
  position: sticky; right: 0; margin-left: auto; flex: 0 0 auto; width: 200px; padding: 4px 9px;
  background: var(--sunk); color: var(--ink);
  border: 1px solid var(--line2); font-family: var(--mono); font-size: 11px; letter-spacing: .04em;
}
.find::placeholder { color: var(--dim); }
.find:focus { border-color: var(--signal); outline: none; }
[hidden] { display: none !important; }
.keys { margin-left: 10px; flex: 0 0 auto; font-family: var(--mono); font-size: 10px; letter-spacing: .06em; color: var(--dim); }
.keys b { color: var(--ink); font-weight: 400; }
@media (max-width: 820px) { .keys { display: none; } }
/* 已了结的两组：只留一行号，点开才逐条 */
details.tfold > summary.tgroup { cursor: pointer; list-style: none; margin: 8px 13px 4px; }
details.tfold > summary.tgroup::-webkit-details-marker { display: none; }
details.tfold > summary.tgroup:hover { color: var(--ink); }
details.tfold[open] > summary.tgroup { color: var(--dim); }
/* 讨论屏把议题与要点放在前面：找议题不该等于翻时间线 */
.cols.topics-first { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(320px, 460px); gap: 26px; }
/* 议题正文折起时那一行：与卡片正文同样的字号，不抢标题 */
details.body > summary { cursor: pointer; list-style: none; color: var(--ink); font-size: 12px; line-height: 1.55; }
details.body > summary::-webkit-details-marker { display: none; }
details.body > summary::after { content: " 展开"; color: var(--signal); font-size: 10px; letter-spacing: .08em; }
details.body[open] > summary::after { content: ""; }
.cols.topics-first .side { order: -1; border-right: 1px solid var(--line); padding-right: 18px; }
.screen { display: none; }
.screen.on { display: block; animation: rise .26s ease-out both; }
@keyframes rise { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
.shd { display: flex; align-items: baseline; gap: 14px; padding-bottom: 8px; border-bottom: 1px solid var(--line2); }
.sidx { font-family: var(--mono); font-size: 10px; letter-spacing: .2em; color: var(--signal); border: 1px solid var(--line2); padding: 2px 5px; }
.sname { margin: 0; font-family: var(--disp); font-size: 17px; letter-spacing: .28em; font-weight: 500; }
.snote { font-family: var(--mono); font-size: 10px; color: var(--dim); letter-spacing: .08em; }
.smeter { margin-left: auto; font-family: var(--mono); font-size: 10px; color: var(--signal); letter-spacing: .12em; }
.cols { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(0, .75fr); gap: 26px; margin-top: 16px; }
.side { border-left: 1px solid var(--line); padding-left: 20px; }
.side .cmd { margin-top: 8px; display: block; }
.colh { margin: 4px 0 10px; font-family: var(--mono); font-size: 9px; letter-spacing: .3em; text-transform: uppercase; color: var(--dim); }
.quiet { margin: 6px 0; font-size: 12.5px; color: var(--dim); }
.k { display: block; margin: 10px 0 3px; font-family: var(--mono); font-size: 8.5px; letter-spacing: .3em; text-transform: uppercase; color: var(--dim); }

/* ----------------------------------------------------------------- turns */
.turns { list-style: none; margin: 0; padding: 0; }
/* 议题卡上「第 N 轮」点过来时，把那一条原文标出来；页面自己滚到锚点。 */
.turn:target { box-shadow: inset 0 0 0 1px var(--warn); }
.tlink { color: var(--warn); text-decoration: none; border-bottom: 1px dotted var(--warn); }
.tlink:hover { border-bottom-style: solid; }
/* 任务依据里的直链：点它切到讨论屏并滚过去；落点闪一下边框好找。 */
.xref { color: var(--signal); text-decoration: none; border-bottom: 1px dotted var(--signal); }
.xref:hover { border-bottom-style: solid; }
.turn:target, .clue:target, .qa:target { box-shadow: inset 0 0 0 1px var(--warn); }
.turn {
  display: grid; grid-template-columns: 64px 40px minmax(0,1fr); gap: 3px 12px;
  padding: 11px 0 11px 13px; border-left: 1px solid var(--line2); border-bottom: 1px solid var(--line);
}
.turn.user { border-left: 2px solid var(--warn); }
.turn.agent { border-left: 2px solid var(--line2); }
.tclock { font-family: var(--mono); font-size: 9.5px; color: var(--dim); padding-top: 4px; }
.twho { font-family: var(--mono); font-size: 9px; letter-spacing: .16em; color: var(--dim); text-align: center; padding-top: 4px; }
.turn.user .twho { color: var(--warn); }
.turn.agent .twho { color: var(--line2); }
details.tsaid > summary { cursor: pointer; font-size: 13px; color: var(--dim); line-height: 1.5; }
details.tsaid[open] > summary { color: var(--dim); }
.tfull { margin: 6px 0 0; font-size: 13.5px; line-height: 1.55; overflow-wrap: anywhere; white-space: pre-wrap; }
.tsaid { margin: 0; font-size: 14.5px; line-height: 1.55; overflow-wrap: anywhere; }
.turn.first .tsaid { font-size: 15.5px; }

/* ------------------------------------------------------------------ qa cards */
.ask { border: 1px solid color-mix(in srgb, var(--warn) 32%, var(--line2)); background: color-mix(in srgb, var(--warn) 5%, var(--panel)); padding: 11px 13px; margin-bottom: 12px; }
.ahead { display: flex; align-items: baseline; gap: 10px; }
.aid { font-family: var(--mono); font-size: 11px; color: var(--warn); letter-spacing: .16em; }
.await { font-family: var(--mono); font-size: 8.5px; letter-spacing: .26em; text-transform: uppercase; color: var(--warn); border: 1px solid currentColor; padding: 1px 5px; }
.atext { margin: 8px 0 0; font-size: 14px; }
.areading { margin: 6px 0 0; font-size: 11.5px; color: var(--dim); }
.areading .k { display: inline; margin: 0 8px 0 0; letter-spacing: .2em; }
// 讨论屏：主轴是轮次，题在右边。题是还没发出去的档案，只在自己的窗口里攒你说的话。
.mainline{border:1px solid var(--line2);padding:14px 16px;margin-bottom:18px}
.mlabel{font-size:10px;letter-spacing:.14em;color:var(--dim)}
.mtext{font-size:19px;line-height:1.5;margin:6px 0 4px}
.mmeta{font-size:11px;color:var(--dim)}
.boxes{display:grid;gap:18px}
.drow{border-left:2px solid var(--line2);padding:6px 0 6px 12px;margin-bottom:10px}
.dtext{margin:0;font-size:14px}
.dwhy,.dcounter{margin:2px 0 0;font-size:11.5px;color:var(--dim)}
.dcounter{color:var(--warn,var(--dim))}
.quiet{color:var(--dim);font-size:12px}
.qlist { list-style: none; margin: 0; padding: 0; }
.clues { list-style: none; margin: 8px 0 0; padding: 7px 0 0; border-top: 1px dashed var(--line2); }
.clue { display: grid; grid-template-columns: 46px minmax(0,1fr); gap: 8px; font-size: 11.5px; color: var(--dim); margin: 0 0 4px; overflow-wrap: anywhere; }
.cclock { font-family: var(--mono); font-size: 8.5px; color: var(--dim); padding-top: 2px; }
.qa.quiet { background: none; border-color: var(--line); padding: 8px 10px; }
.side .colh:first-of-type { margin-top: 0; }
.qa { border: 1px solid var(--line2); background: var(--panel2); padding: 11px 12px; margin: 0 0 8px; }
.qa[data-state="pending"] { border-color: color-mix(in srgb, var(--warn) 40%, var(--line2)); background: color-mix(in srgb, var(--warn) 4%, var(--panel2)); }
.qhead { display: flex; align-items: baseline; gap: 9px; }
.qstate { font-family: var(--mono); font-size: 8.5px; letter-spacing: .2em; padding: 0 5px; border: 1px solid currentColor; color: var(--dim); }
.qa[data-state="pending"] .qstate { color: var(--warn); }
.qa[data-state="resolved"] .qstate { color: var(--signal); }
.qmeta { margin-left: auto; font-family: var(--mono); font-size: 9px; color: var(--dim); white-space: nowrap; }
.qa .atext { margin: 7px 0 0; font-size: 13.5px; }
.qa .qdone { margin: 7px 0 0; font-size: 12.5px; color: var(--ink); }
.qa .qdone.quiet { color: var(--dim); }
.qfoot { margin: 7px 0 0; font-family: var(--mono); font-size: 8.5px; color: var(--dim); }
.qfoot:empty { display: none; }
.edges { list-style: none; margin: 8px 0 0; padding: 0; }
.edge { display: grid; grid-template-columns: 34px minmax(0,1fr) auto; gap: 10px; align-items: baseline; padding: 6px 0; border-bottom: 1px solid var(--line); font-size: 12.5px; }
.ekind { font-family: var(--mono); font-size: 8.5px; letter-spacing: .12em; color: var(--warn); }
.ewho { font-family: var(--mono); font-size: 8.5px; color: var(--dim); white-space: nowrap; }

/* -------------------------------------------------------------- segments */
.segs { margin-top: 16px; display: flex; flex-direction: column; gap: 14px; }
.seg { border: 1px solid var(--line); background: var(--panel); }
/* 一段一折：头是 summary，收起时只剩这一行；当前段默认展开（段条上的箭头说得出方向）。 */
.seg > summary.segbar { cursor: pointer; list-style: none; user-select: none; }
.seg > summary.segbar::-webkit-details-marker { display: none; }
.seg > summary.segbar::after {
  content: "▾"; grid-column: 8; color: var(--dim); font-size: 11px; text-align: right; padding-right: 4px;
}
.seg:not([open]) > summary.segbar::after { content: "▸"; }
.seg > summary.segbar:hover { background: color-mix(in srgb, var(--panel2) 70%, var(--line)); }
.seg[open] > summary.segbar { border-bottom: 1px solid var(--line); }
.segbody { padding: 0; }
.seg:not([open]) { background: var(--sunk); }
.seg:not([open]) .scount, .seg:not([open]) .smeter2 { opacity: .82; }
/* 折起来的更早记录与长正文 */
details.more { margin: 10px 0 4px; }
details.more > summary {
  cursor: pointer; list-style: none; font-size: 11px; letter-spacing: .06em; color: var(--dim);
  padding: 6px 10px; border: 1px dashed var(--line2); background: var(--sunk);
}
details.more > summary::-webkit-details-marker { display: none; }
details.more > summary::before { content: "▸ "; }
details.more[open] > summary::before { content: "▾ "; }
details.more > summary:hover { color: var(--ink); border-color: var(--dim); }
/* 锚点跳转要落在屏幕上，不被顶栏压住 */
[id] { scroll-margin-top: 84px; }
.screen { scroll-margin-top: 40px; }
h1, h2, h3 { scroll-margin-top: 96px; }
:focus-visible { outline: 2px solid var(--signal); outline-offset: 2px; }
/* 窄屏：三屏标签横排（不换行），议题栏排到时间线上面，屏头竖排。
   以前窄到 520 时格子互相挤压，议题卡会被压成一条竖线。 */
@media (max-width: 820px) {
  .rail { display: flex; flex-wrap: nowrap; overflow-x: auto; gap: 0; }
  .rail .arrow { display: none; }
  .tab { flex: 0 0 auto; min-width: 128px; }
  .shd { flex-direction: column; align-items: flex-start; gap: 4px; }
  .cols, .cols.topics-first { grid-template-columns: minmax(0, 1fr); gap: 18px; }
  /* 窄屏也要议题在前：找议题是这个屏最常见的动作 */
  .cols.topics-first .side { order: -1; border-right: 0; padding-right: 0; border-bottom: 1px solid var(--line); padding-bottom: 14px; }
  .side { border-left: 0; padding-left: 0; }
  .snips { top: 0; }
  [id] { scroll-margin-top: 72px; }
}
@media (prefers-reduced-motion: reduce) {
  .screen.on, .hud::after { animation: none; }
  * { transition: none !important; }
}
/* 顶栏跟着滚：一百多条记录之后，还知道自己在哪一屏 */
.hud { position: sticky; top: 0; z-index: 20; background: color-mix(in srgb, var(--void) 88%, transparent); backdrop-filter: blur(8px); }
.seg.here { border-color: color-mix(in srgb, var(--signal) 45%, var(--line2)); }
.segbar {
  display: grid; grid-template-columns: 34px 82px auto 92px minmax(0,1fr) auto auto; align-items: center; gap: 14px;
  padding: 8px 13px; background: var(--panel2); border-bottom: 1px solid var(--line);
}
.seg.here .segbar { box-shadow: inset 2px 0 0 var(--signal); }
.sid { font-family: var(--mono); font-size: 11.5px; letter-spacing: .12em; color: var(--signal); }
.scount, .swhen { font-family: var(--mono); font-size: 9.5px; color: var(--dim); letter-spacing: .08em; }
.smeter2 { display: block; height: 3px; background: var(--line2); position: relative; }
.sfill { display: block; height: 100%; background: var(--signal); box-shadow: 0 0 7px color-mix(in srgb, var(--signal) 65%, transparent); }
.swhen { justify-self: end; }
.tag { font-family: var(--mono); font-size: 8.5px; letter-spacing: .22em; padding: 2px 7px; border: 1px solid currentColor; text-transform: uppercase; }
.tag.pass { color: var(--signal); }
.tag.fail { color: var(--fail); }
.tag.grit { color: var(--warn); border-style: dashed; }
.tag.quiet { color: var(--dim); }
.why { margin: 9px 13px 0; font-family: var(--mono); font-size: 10px; color: var(--warn); }
.revline { margin: 9px 13px 0; font-family: var(--mono); font-size: 9.5px; color: var(--dim); }
.fds { margin: 10px 13px 4px; display: flex; flex-direction: column; gap: 4px; }
.fdshead { display: flex; justify-content: space-between; align-items: baseline; margin: 0 0 2px; }
.fdshead .fx { font-family: var(--mono); font-size: 8.5px; letter-spacing: .18em; color: var(--dim); text-transform: uppercase; }
.fd { border-left: 1px solid color-mix(in srgb, var(--fail) 40%, var(--line2)); background: color-mix(in srgb, var(--fail) 5%, transparent); }
.fd > summary {
  display: grid; grid-template-columns: auto minmax(0,1fr) 18px; gap: 4px 9px; align-items: baseline;
  padding: 6px 10px; cursor: pointer; list-style: none;
}
.fd > summary::-webkit-details-marker { display: none; }
.fd > summary:hover { background: color-mix(in srgb, var(--fail) 9%, transparent); }
.fid { font-family: var(--mono); font-size: 8.5px; letter-spacing: .12em; color: var(--fail); border: 1px solid color-mix(in srgb, var(--fail) 45%, transparent); padding: 0 4px; }
.ftitle { font-size: 12.5px; line-height: 1.4; color: color-mix(in srgb, var(--ink) 88%, var(--dim)); }
.fx { font-family: var(--mono); font-size: 8.5px; color: var(--dim); text-align: right; }
.fd > summary .fx::after { content: "+"; margin-left: 4px; color: var(--warn); }
.fd[open] > summary .fx::after { content: "−"; }
.fbody {
  margin: 0; padding: 2px 12px 11px 12px; font-family: var(--mono); font-size: 11.5px; line-height: 1.62;
  color: color-mix(in srgb, var(--ink) 74%, var(--dim)); max-width: 88ch; white-space: pre-wrap; overflow-wrap: anywhere;
}

/* ----------------------------------------------------------------- tasks */
.tgroup { margin: 14px 0 6px; font-size: 11px; letter-spacing: .08em; color: var(--dim2); text-transform: uppercase; }
.tgroup[data-group="doing"] { color: var(--accent); }
.tasks { display: flex; flex-direction: column; }
.task { border-bottom: 1px solid var(--line); }
.task:last-child { border-bottom: 0; }
.task > summary {
  display: grid; grid-template-columns: 12px 42px minmax(0,1fr) auto; grid-template-rows: auto auto;
  gap: 2px 10px; align-items: baseline; padding: 9px 13px; cursor: pointer; list-style: none;
}
.task > summary::-webkit-details-marker { display: none; }
.task > summary:hover { background: var(--panel2); }
.led { width: 7px; height: 7px; background: var(--line2); justify-self: center; align-self: center; }
.led.todo { background: var(--warn); box-shadow: 0 0 6px color-mix(in srgb, var(--warn) 60%, transparent); }
.led.done { background: var(--signal); box-shadow: 0 0 6px color-mix(in srgb, var(--signal) 55%, transparent); }
.led.accepted { background: var(--signal); opacity: .45; }
.led.deferred { background: transparent; border: 1px dashed var(--dim); }
.led.dropped { background: transparent; border: 1px solid var(--fail); }
.trevived { font-size: 11px; color: var(--warn, #d8a657); }
.torder { font-size: 11px; color: var(--dim); }
.tid { font-family: var(--mono); font-size: 9.5px; color: var(--dim); letter-spacing: .1em; }
.ttitle { font-size: 14px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.task[data-status="dropped"] .ttitle { color: var(--dim); text-decoration: line-through; text-decoration-color: color-mix(in srgb, var(--fail) 60%, transparent); }
.tmeta { display: flex; gap: 8px; align-items: baseline; justify-self: end; }
.tstate { font-family: var(--mono); font-size: 8.5px; letter-spacing: .16em; color: var(--dim); }
.tpins { font-family: var(--mono); font-size: 8.5px; color: var(--dim); border: 1px solid var(--line2); padding: 0 5px; }
.tundone { font-family: var(--mono); font-size: 8.5px; color: var(--fail); border: 1px dashed currentColor; padding: 0 5px; }
.tbatch { font-family: var(--mono); font-size: 8.5px; color: var(--warn); border: 1px dotted currentColor; padding: 0 5px; }
.tfiles { grid-column: 3 / -1; font-family: var(--mono); font-size: 9px; color: var(--dim); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tgist { grid-column: 1 / -1; padding-left: 22px; font-size: 11px; line-height: 1.45; color: var(--soft); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tbody { padding: 2px 13px 12px 13px; border-top: 1px dashed var(--line2); background: var(--sunk); }
.crit { margin: 0; font-size: 12.5px; line-height: 1.5; }
.proofs { list-style: none; margin: 0; padding: 0; }
.proof { display: grid; grid-template-columns: 8px minmax(0,1fr) auto; gap: 2px 9px; padding: 6px 0; border-bottom: 1px dotted var(--line); }
.proof:last-child { border-bottom: 0; }
.dot { width: 5px; height: 5px; background: var(--signal); align-self: start; margin-top: 6px; }
.pclaim { font-size: 12px; line-height: 1.5; overflow-wrap: anywhere; }
.pmeta { font-family: var(--mono); font-size: 9px; color: var(--dim); }
.pins { grid-column: 2 / -1; display: flex; flex-wrap: wrap; gap: 3px 10px; margin-top: 2px; }
.ppin { display: inline-flex; align-items: center; gap: 4px; }
.ppath { font-family: var(--mono); font-size: 9px; color: var(--dim); }
.dig {
  display: inline-flex; align-items: center; gap: 4px; cursor: pointer;
  font-family: var(--mono); font-size: 9px; color: var(--signal);
  background: transparent; border: 1px solid color-mix(in srgb, var(--signal) 34%, var(--line2)); padding: 1px 5px;
}
.dig .dc { color: var(--dim); }
.dig:hover { background: color-mix(in srgb, var(--signal) 10%, transparent); }
.moved { margin: 0; font-family: var(--mono); font-size: 9.5px; color: var(--dim); }
.undones { list-style: none; margin: 8px 0 0; padding: 0; }
.undone { font-size: 11px; color: var(--fail); padding: 2px 0; }

/* -------------------------------------------------------------- acceptance */
.vcard { border: 1px solid var(--line); background: var(--panel); margin-bottom: 12px; }
.vcard[data-kind="fail"] { border-left-color: var(--fail); border-left-style: solid; border-left-width: 2px; }
.vcard[data-kind="pass"] { border-left: 2px solid var(--signal); }
.vcard[data-kind="grit"] { border-left: 2px dashed var(--warn); }
.vhead { display: flex; gap: 14px; align-items: baseline; padding: 11px 13px 8px; border-bottom: 1px solid var(--line); }
.vid { font-family: var(--mono); font-size: 15px; letter-spacing: .1em; color: var(--signal); }
.vword { font-family: var(--mono); font-size: 10px; letter-spacing: .22em; text-transform: uppercase; }
.vcard[data-kind="fail"] .vword { color: var(--fail); }
.vcard[data-kind="pass"] .vword { color: var(--signal); }
.vcard[data-kind="grit"] .vword { color: var(--warn); }
.vcard[data-kind="quiet"] .vword { color: var(--dim); }
.vmeta { font-family: var(--mono); font-size: 9.5px; color: var(--dim); }
.vcount { margin-left: auto; font-family: var(--mono); font-size: 9.5px; color: var(--dim); letter-spacing: .1em; }
.vbrief { margin: 8px 13px 0; font-family: var(--mono); font-size: 9.5px; color: var(--dim); }
.vcard .fds { margin: 8px 13px 12px; }
.goal { margin: 0 0 14px; padding: 10px 13px; border-left: 2px solid var(--signal); background: var(--sunk); font-size: 13px; line-height: 1.55; }
.goal .k { color: var(--dim); font-family: var(--mono); font-size: 10.5px; letter-spacing: .08em; margin-right: 9px; }
.checks { list-style: none; margin: 0; padding: 0; }
.chk { display: grid; grid-template-columns: 18px minmax(0,1fr); gap: 4px 6px; padding: 5px 0; border-bottom: 1px dotted var(--line); align-items: baseline; }
.cbox { font-family: var(--mono); font-size: 11px; color: var(--warn); }
.chk.ok .cbox { color: var(--signal); }
.clabel { font-size: 12px; }
.cwhy { grid-column: 2; font-family: var(--mono); font-size: 9.5px; color: var(--dim); }
.blockers { list-style: none; margin: 0; padding: 0; }
.blockers li { position: relative; padding: 5px 0 5px 14px; font-size: 12px; color: var(--warn); }
.blockers li::before { content: ""; position: absolute; left: 0; top: 11px; width: 4px; height: 4px; background: currentColor; }
.ok { margin: 4px 0; font-family: var(--mono); font-size: 11px; color: var(--signal); }
.signwords { margin: 6px 0 2px; font-size: 14px; color: var(--ink); border-left: 2px solid var(--signal); padding-left: 10px; }
.gate { display: flex; gap: 6px; margin: 8px 0 4px; }
.gate input { flex: 1; min-width: 0; background: transparent; border: 1px solid var(--line2); color: var(--ink);
  font: inherit; font-size: 12px; padding: 5px 8px; border-radius: 2px; }
.gate input::placeholder { color: var(--dim); }
.gate input:focus { outline: none; border-color: var(--signal); }
.gpress { border: 1px solid var(--signal); background: transparent; color: var(--signal); font: inherit;
  font-family: var(--mono); font-size: 11px; letter-spacing: .04em; padding: 5px 10px; cursor: pointer; border-radius: 2px;
  white-space: nowrap; }
.gpress:hover { background: var(--signal); color: var(--bg); }
.gpress:disabled { opacity: .5; cursor: default; }
.djump { margin: 0; padding: 0 18px 12px; }
/* 按钮长在 directive 里：它下面那句解释在窄屏上要能折行，不能撑出一条横滚 */
.directive .gate { margin-top: 10px; flex-wrap: wrap; }
.directive .gask { white-space: normal; flex: 1 1 auto; min-width: 0; }
.djump a { font-family: var(--mono); font-size: 11px; letter-spacing: .06em; color: var(--signal); text-decoration: none;
  border-bottom: 1px solid color-mix(in srgb, var(--signal) 40%, transparent); }
.djump a:hover { border-bottom-color: var(--signal); }
.directive .gate.small { margin: 0 18px 12px; }
.gate.small { margin-top: 8px; align-items: center; padding: 0 14px; }
.gask { font-size: 12px; color: var(--dim); white-space: nowrap; }
.gate.small .gpress { font-size: 10px; padding: 4px 8px; }
.exempts { list-style: none; margin: 0; padding: 0; }
.exempts li { font-size: 11.5px; color: var(--dim); padding: 2px 0; }

/* ---------------------------------------------------------------- archive */
.archive { margin-top: 34px; padding-top: 14px; border-top: 1px solid var(--line2); }
.archive ul { list-style: none; margin: 0; padding: 0; }
.arc { display: grid; grid-template-columns: 52px minmax(0,1fr) 58px minmax(0,1fr) auto; gap: 14px; padding: 7px 0; border-bottom: 1px solid var(--line); font-family: var(--mono); font-size: 9.5px; color: var(--dim); }
.aid { color: var(--signal); }
.atitle { color: var(--ink); font-family: var(--disp); font-size: 12px; }
.asegs { display: flex; gap: 10px; flex-wrap: wrap; }

/* ------------------------------------------------------------------- foot */
.foot { display: flex; gap: 20px; flex-wrap: wrap; margin-top: 30px; padding-top: 11px; border-top: 1px solid var(--line2); font-family: var(--mono); font-size: 9.5px; color: var(--dim); letter-spacing: .08em; }
.fk { color: var(--signal); text-transform: uppercase; letter-spacing: .2em; }
.fs { color: var(--warn); }
.live { margin-left: auto; }

body.only-debt .task[data-status="accepted"], body.only-debt .task[data-status="dropped"] { display: none; }

@media (max-width: 900px) {
  .frame { padding: 0 15px 70px; }
  .hud { flex-wrap: wrap; gap: 10px 18px; }
  .reads { margin-left: 0; order: 4; width: 100%; }
  .tools { margin-left: auto; }
  .cols { grid-template-columns: 1fr; gap: 18px; }
  .side { border-left: 0; padding-left: 0; border-top: 1px solid var(--line); padding-top: 12px; }
  /* 三屏标签在窄屏横排：竖着排会把第一屏推下去半屏，翻一次的代价比看清它更大。 */
  .rail { flex-wrap: nowrap; overflow-x: auto; }
  .tab { flex: 0 0 auto; min-width: 46%; border-right: 1px solid var(--line); border-bottom: 0; }
  .arrow { display: none; }
  .dwhat { font-size: 19px; }
  .smeter2 { display: none; }
  .segbar { grid-template-columns: 30px 70px 1fr; row-gap: 4px; }
  .swhen, .stamp { grid-column: 3; justify-self: start; }
  .task > summary { grid-template-columns: 12px 38px minmax(0,1fr); }
  .tmeta { grid-column: 3; justify-self: start; }
  .tfiles { grid-column: 2 / -1; }
  .proof { grid-template-columns: 8px minmax(0,1fr); }
  .pmeta { grid-column: 2; }
  .arc { grid-template-columns: 44px 1fr; }
  .vhead { flex-wrap: wrap; }
  .vcount { margin-left: 0; width: 100%; }
}
@media (prefers-reduced-motion: reduce) {
  .hud::after, .tab.on .tmark, .screen.on { animation: none; }
}
.tjudge{margin-left:6px;padding:0 5px;border:1px solid currentColor;border-radius:2px;font-size:10px;letter-spacing:.06em}
.tjudge.ok{color:var(--signal)}
.tjudge.no{color:var(--fail)}
.judged{margin:2px 0 0;font-size:12px;line-height:1.5;color:var(--dim)}
.judged.ok{color:#8fd9c9}
.judged.no{color:#d99a9a}
.vtrace{margin-left:8px;font-size:10px;letter-spacing:.06em;color:var(--dim);border:1px solid var(--line2);padding:0 5px;border-radius:2px}
.hist{margin:6px 0 0;border-top:1px dashed var(--line);padding-top:6px}
.hist>summary{cursor:pointer;font-size:11px;letter-spacing:.08em;color:var(--dim);list-style:none}
.hist>summary::-webkit-details-marker{display:none}
.hist>summary:before{content:"▸ ";color:var(--line2)}
.hist[open]>summary:before{content:"▾ "}
.hist ol{list-style:none;margin:6px 0 0;padding:0 14px}
.hist li{display:block;padding:6px 0;border-bottom:1px solid var(--line);font-size:11px;line-height:1.6}
.hist .hline{display:flex;gap:10px;align-items:baseline}
.hist .hb{margin-left:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dim)}
.hist .hn{display:block;color:var(--ink);padding-left:2px}
.hist li:last-child{border-bottom:0}
.hist .hat{color:var(--dim);white-space:nowrap;font-variant-numeric:tabular-nums}
.hist .hwho{color:var(--dim)}
.hist li.ok .hv{color:var(--signal)}
.hist li.no .hv{color:var(--fail)}
.hist li.void{opacity:.55}

</style>`;

export const SCRIPT = `<script>
// 顶栏那个 STATE 要跟着屏走：网页里切了屏，头部还写「执行」就是两份说法。
const WORDS = { discuss: "讨论", execute: "执行", accept: "验收" };
const goto = (name, id) => {
  const tab = document.querySelector('.tab[data-screen="' + name + '"]');
  if (tab) tab.click();
  const word = document.querySelector("[data-state]");
  if (word && WORDS[name]) { word.textContent = WORDS[name]; word.setAttribute("data-state", name); }
  const target = id ? document.getElementById(id) : null;
  if (target) setTimeout(() => target.scrollIntoView({ block: "start" }), 0);
};
document.addEventListener("click", (event) => {
  const tab = event.target.closest(".tab");
  if (tab) {
    const name = tab.getAttribute("data-screen");
    document.querySelectorAll(".tab").forEach((one) => {
      const on = one === tab;
      one.classList.toggle("on", on);
      one.setAttribute("aria-pressed", on ? "true" : "false");
    });
    document.querySelectorAll(".screen").forEach((one) => {
      one.classList.toggle("on", one.getAttribute("data-screen") === name);
    });
    return;
  }
  // 依据里的直链：目标在另一屏（讨论屏），先切过去再滚到锚点。
  // 光靠 href="#id" 不够——目标屏还 display:none 时浏览器滚不动。
  const xref = event.target.closest(".xref");
  if (xref) {
    event.preventDefault();
    const screen = xref.getAttribute("data-screen");
    if (screen) {
      const tab = document.querySelector('.tab[data-screen="' + screen + '"]');
      if (tab) tab.click();
    }
    const id = String(xref.getAttribute("href") ?? "").replace(/^#/, "");
    const target = id ? document.getElementById(id) : null;
    if (target) {
      history.replaceState(null, "", "#" + id);
      setTimeout(() => target.scrollIntoView({ block: "start" }), 0);
    }
    return;
  }
  const copy = event.target.closest("[data-copy]");
  if (copy) {
    const text = copy.getAttribute("data-copy");
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => say("已复制 · " + text.slice(0, 34)), () => say("复制不了 · 手动选"));
    return;
  }
  const tool = event.target.closest(".tool");
  if (tool && tool.hasAttribute("data-filter")) {
    const on = document.body.classList.toggle("only-debt");
    tool.setAttribute("aria-pressed", on ? "true" : "false");
    return;
  }
  if (tool && tool.hasAttribute("data-theme")) {
    const dark = document.documentElement.getAttribute("data-theme") !== "light";
    document.documentElement.setAttribute("data-theme", dark ? "light" : "dark");
    tool.textContent = dark ? "暗" : "明";
    tool.setAttribute("aria-pressed", dark ? "true" : "false");
  }
});
// 在目录条那个框里打字：把这一屏里不匹配的段、条目、议题收起来。
// 匹配的是「号 + 标题」那段小写文本（data-q），不是整页 HTML——别让边框颜色之类的字参与。
const findIn = (screen, word) => {
  const q = String(word ?? "").trim().toLowerCase();
  const scope = screen || document;
  scope.querySelectorAll("[data-q]").forEach((node) => {
    const hit = q === "" || node.getAttribute("data-q").includes(q);
    node.toggleAttribute("hidden", !hit);
  });
  // 段是骨架，不参与过滤：段号仍是路标，只是里面的条目少了。收着的段里命中一条就替人展开，
  // 不然筛完看着像「这一段空了」。
  scope.querySelectorAll(".seg").forEach((seg) => {
    if (q === "") return;
    if (seg.querySelector("[data-q]:not([hidden])")) seg.setAttribute("open", "");
  });
  scope.querySelectorAll(".snip").forEach((snip) => {
    const id = String(snip.getAttribute("href") ?? "").slice(1).toLowerCase();
    snip.toggleAttribute("hidden", q !== "" && !id.includes(q));
  });
};
// 地址里带一句也行：#screen-execute?find=S02.9（与在框里打字走同一段）。
const findFromHash = () => {
  const raw = String(location.hash ?? "");
  const at = raw.indexOf("?find=");
  if (at < 0) return;
  const word = decodeURIComponent(raw.slice(at + 6));
  const box = document.querySelector("[data-find]");
  if (box) { box.value = word; findIn(box.closest(".screen"), word); }
};
document.addEventListener("input", (event) => {
  const box = event.target.closest("[data-find]");
  if (!box) return;
  findIn(box.closest(".screen"), box.value);
});
// 键盘：一百多条之后，鼠标滚动与点算不上快。
// "/" 跳到这一屏的「找」，1/2/3 切屏，j/k 在段之间上下走，Esc 把「找」清空并交还焦点。
// 在输入框里打字时一律不接管（那是人在写字，不是在指挥这一屏）。
const typing = (event) => {
  const node = event.target;
  if (!node) return false;
  const tag = String(node.tagName ?? "").toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || node.isContentEditable;
};
const liveScreen = () => document.querySelector(".screen.on") || document;
const jumpSeg = (step) => {
  const scope = liveScreen();
  const segs = [...scope.querySelectorAll(".seg")];
  if (segs.length === 0) return;
  const at = segs.findIndex((seg) => seg.getBoundingClientRect().top > 60);
  const from = at < 0 ? segs.length - 1 : at;
  const next = segs[Math.min(segs.length - 1, Math.max(0, from + step))];
  next.scrollIntoView({ block: "start" });
  next.setAttribute("open", "");
};
document.addEventListener("keydown", (event) => {
  if (typing(event) || event.metaKey || event.ctrlKey || event.altKey) return;
  const key = String(event.key ?? "");
  if (key === "/") {
    const box = liveScreen().querySelector("[data-find]");
    if (box) { event.preventDefault(); box.focus(); box.select(); }
  } else if (key === "1" || key === "2" || key === "3") {
    const name = ["discuss", "execute", "accept"][Number(key) - 1];
    if (name) { event.preventDefault(); goto(name); }
  } else if (key === "j" || key === "k") {
    event.preventDefault(); jumpSeg(key === "j" ? 1 : -1);
  } else if (key === "Escape") {
    const box = document.activeElement?.closest?.("[data-find]");
    if (box) { box.value = ""; findIn(box.closest(".screen"), ""); box.blur(); }
  }
});
document.addEventListener("submit", (event) => {
  const form = event.target.closest("[data-gate]");
  if (!form) return;
  event.preventDefault();
  const action = form.getAttribute("data-gate");
  const body = { action };
  if (action === "sign") body.words = (form.querySelector(".gwords") || {}).value || "";
  if (action === "judgement" || action === "review-start") body.segment = form.getAttribute("data-segment");
  if (action === "topic-establish" || action === "topic-release") body.topic = form.getAttribute("data-topic");
  const button = form.querySelector(".gpress");
  if (button) button.disabled = true;
  fetch("/gate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
    .then((response) => response.json().then((answer) => ({ ok: response.ok && answer.ok, why: answer.why })))
    .then((answer) => {
      if (button) button.disabled = false;
      if (answer.ok) { say("已经记下 · 跟着账本刷新"); return; }
      if (form.querySelector(".gwords")) form.querySelector(".gwords").value = "";
      say(answer.why || "按不下去");
    })
    .catch(() => { if (button) button.disabled = false; say("面板没连上"); });
});
const say = (text) => {
  const live = document.getElementById("live");
  if (!live) return;
  live.textContent = text;
  setTimeout(() => { live.textContent = "跟着账本刷新"; }, 1600);
};
if (window.EventSource) {
  const source = new EventSource("/events");
  source.addEventListener("change", () => {
    say("账本动了 · 重排中");
    setTimeout(() => location.reload(), 220);
  });
  // hello 里带的是服务端那一版代码的指纹：和页面自己那版不一样，说明面板已经换代，
  // 整页重来一次才是最新的。断线也照这个路子走——重连之后 hello 会再说一次。
  let own = null;
  source.addEventListener("hello", (event) => {
    let build = null;
    try {
      build = JSON.parse(event.data).build ?? null;
    } catch {
      build = null;
    }
    if (build === null) {
      say("跟着账本刷新");
      return;
    }
    if (own === null) {
      own = build;
      say("跟着账本刷新");
      return;
    }
    if (own !== build) {
      say("面板换了新的一版 · 重载");
      setTimeout(() => location.reload(), 120);
      return;
    }
    say("跟着账本刷新");
  });
  source.onerror = () => say("断开 · 正在重连");
} else {
  say("离线快照");
}
// 页面自己先打开的那一屏，头部与标题都跟着它——否则一进来就是两种说法。
{
  const first = document.querySelector(".screen.on");
  const name = first ? first.getAttribute("data-screen") : null;
  if (name && WORDS[name]) {
    const word = document.querySelector("[data-state]");
    if (word) { word.textContent = WORDS[name]; word.setAttribute("data-state", name); }
    document.title = "deed · " + WORDS[name];
  }
}
// 带着 #screen-execute 或 #S02.20 这样的地址进来，直接落在那一屏、那一段；
// 后面接 ?find=S02.9 就是顺手把这一屏筛一遍（筛在切屏之后，筛的是要落的那一屏）。
if (location.hash) {
  const whole = String(location.hash).slice(1);
  const cut = whole.indexOf("?");
  const raw = cut < 0 ? whole : whole.slice(0, cut);
  const word = cut < 0 ? "" : new URLSearchParams(whole.slice(cut + 1)).get("find") ?? "";
  const named = document.getElementById(raw);
  const asked = /^screen-/.test(raw)
    ? raw.slice(7)
    : named && named.closest(".screen") ? named.closest(".screen").getAttribute("data-screen") : null;
  if (asked) {
    goto(asked, /^screen-/.test(raw) ? null : raw);
    const box = document.querySelector('.screen[data-screen="' + asked + '"] [data-find]');
    if (box && word) { box.value = word; findIn(box.closest(".screen"), word); }
  }
}
</script>`;
