// cli/topic/show.mjs：一个议题现在是什么样——它的标题、要点、正文，以及下一步该按哪儿。
// 它只印：成立与出口都是人的动作，这里只说清它们在面板上。
import { topicOf } from "./look.mjs";

export function showTopic(head) {
  const t = topicOf(head);
  console.log(
    "议题 · " + t.id + " · " + t.title + " · " +
      ({ draft: "等你确认成立", established: "等你确认出口", released: "已锁定，可以出口为任务" })[t.state],
  );
  console.log("  要点 " + t.points.length + " 条 · " + (t.body || "还没有正文"));
  if (t.state === "draft") console.log("  成立与出口都在面板上按：deed panel");
  if (t.state === "released")
    console.log(
      (t.exported ?? []).length
        ? "  已经出口的条目：" + t.exported.join("、")
        : "  可以出口成清单里的任务：在清单里写一行 来自：" + t.id,
    );
}
