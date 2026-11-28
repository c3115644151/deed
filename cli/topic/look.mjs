// cli/topic/look.mjs：这个议题现在是什么样——按 id 取一条，取不到就说清账本里没有。
import { fail, load } from "../session.mjs";

export const topicOf = (id) => {
  const { doc } = load();
  const session = doc.sessions.at(-1);
  const topic = (session?.topics ?? []).find((one) => one.id === id);
  if (!topic) fail("账本里没有议题 " + id);
  return topic;
};
