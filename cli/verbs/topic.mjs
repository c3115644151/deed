import { parse, guard } from "../session.mjs";
import { createTopic } from "../topic/create.mjs";
import { showTopic } from "../topic/show.mjs";
import { updateBody } from "../topic/body.mjs";
import { settleTopic } from "../topic/settle.mjs";

// deed topic：建议题 / 看一个议题 / 给草稿补正文 / 把它定下来。
export default function topic(argv) {
  const [head, ...rest] = argv;
  const { flags, words } = parse(rest, "topic");
  guard(() => {
    const named = head && /^I\d+$/u.test(head);
    if (named && (flags.establish || flags.release)) return settleTopic(flags, head);
    if (named && flags.body) return updateBody(flags, head);
    if (named && !flags.body && !flags.title) return showTopic(head);
    return createTopic(flags, head, words);
  });
}
