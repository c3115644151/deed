// cli/session/state/dossier.mjs：有档案时那几行——档案抬头、名字、入口、计划段、状态、目的。
import { phaseById, phaseLabel } from "../../../core/facts/roadmap.mjs";
import { goalOf, phaseOf, statusOf } from "../../../core/mechanisms/executors/session.mjs";
import { hubPort, projectId, readHub } from "../../../lib/projects.mjs";
import { notesHasContent } from "../../../lib/session-dir.mjs";
import { stamp0 } from "../../../lib/format.mjs";
import { userTurns } from "../../../core/facts/turns.mjs";
import { ROOT } from "../base.mjs";
import { loose } from "../loose.mjs";
import { segmentsView } from "./segments-view.mjs";
import { owed } from "./owed.mjs";
import { pending } from "./pending.mjs";

export function dossier(doc, open, config, { full }) {
  console.log(
    "档案 " + open.id + (open.name?.text ? " · " + open.name.text : "") + " · 开于 " + stamp0(open.openedAt) + " · " + userTurns(open).length + " 轮 · " + open.segments.length + " 段",
  );
  if (full && !open.name?.text) console.log('  名字 · 未定（deed session --name "一句话的档案名"）');
  // 入口是机器上的进程，不是账本里的事：一格端口服务所有已登记项目，这一期只是其中一条 /p/<id>/。
  // 探活交给 deed panel；这里只读名单里记着的那一格与它最后一次运行的 pid。
  if (full) {
    const hub = readHub();
    const runtime = hub.runtime;
    console.log(
      "  入口 · " + (runtime ? "记着 " + hubPort() + " · pid " + runtime.pid : "没记过运行中的入口（deed panel 会起一格并登记）") +
        " · 这一期 · /p/" + projectId(ROOT) + "/" +
        // 两个号分开说：入口服务所有登记项目，这一个数只属于「这一份账本单独预览」。
        (config.board?.port ? " · 预览号 " + config.board.port + "（deed serve，只管这一份账本）" : ""),
    );
  }
  if (open.phase) {
    const phase = phaseById(doc.roadmap, open.phase);
    if (phase) console.log("  计划段 · " + phaseLabel(phase));
  }
  // 状态（生命周期）与环节（在干什么）分开说：目录只是文档的住处，这两样都是算出来的。
  console.log("  状态 · " + ({ active: "活跃", awaiting: "待签收", archived: "归档" }[statusOf(open)] ?? "—") + " · 阶段 · " + ({ discuss: "讨论", execute: "执行", accept: "验收", archived: "归档" }[phaseOf(open)] ?? "—"));
  // 这一期要做成什么，是签收的尺子，也是审查者回头看直接时的背景。
  // 单段的期里它只是背景，不必天天催一句「还没有」；多段的期每段之后还要对着它说通不通，
  // 才把它按尺子的名字印出来。缺席只在它真的要用的地方说，其余时候不吭声。
  const aim = goalOf(open);
  const multi = open.segments.length > 1;
  if (full && aim && !notesHasContent(ROOT, open)) console.log("  速记 · 空（没有讨论记录）");
  if (aim) console.log("  " + (multi ? "整期的目的 · " : "目的 · ") + aim);
  else if (multi)
    console.log('  整期的目的 · 未写（写在清单第一行「# 这一期要做成什么」之下，deed submit 记账）；签收以它为标准');
  segmentsView(config, open, full);
  owed(doc, open, config);
  pending(doc, open);
  // 没立条目就动了项目文件：唯一一种真异常。照样量得到、照样说，但不拒也不回退——
  // 出路是补一条条目把它认领下来（那条条目的起点用上一个检查点，§17.1）。
  for (const line of loose(open, ROOT)) console.log("  " + line);
}